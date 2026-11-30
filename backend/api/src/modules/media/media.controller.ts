import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
  BadRequestException,
  ParseUUIDPipe,
  PayloadTooLargeException,
  Req,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import type { MultipartFile } from '@fastify/multipart';
import { Throttle } from '@nestjs/throttler';
import {
  MEDIA_MAX_UPLOAD_BYTES,
  MediaBatchSelectionSchema,
  MediaConvertFieldsSchema,
  type MediaBatchSelection,
} from '@ruvlora/shared';
import { z } from 'zod';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  MediaService,
  type ListMediaResponse,
  type MediaAssetRole,
  type MediaFolder,
  type ProcessedMediaResult,
} from './media.service';

const UpdateMediaSchema = z.object({
  displayName: z.string().trim().min(1).max(255).optional(),
  altText: z.string().trim().max(255).nullable().optional(),
  assetRole: z.enum(['thumbnail', 'gallery', 'general']).optional(),
  tags: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
});

type UpdateMediaDto = z.infer<typeof UpdateMediaSchema>;

function readMultipartFieldValue(
  fields: Record<string, unknown> | undefined,
  key: string,
): string | undefined {
  const entry = fields?.[key] as { value?: unknown } | Array<{ value?: unknown }> | undefined;
  const item = Array.isArray(entry) ? entry[0] : entry;
  return typeof item?.value === 'string' ? item.value : undefined;
}

function parseMultipartTags(raw: string | undefined): string[] {
  if (!raw || !raw.trim()) return [];
  const trimmed = raw.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter((v): v is string => typeof v === 'string');
      }
    } catch {
      // Fall back to comma-separated parsing
    }
  }
  return trimmed
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Reads the single uploaded file; an over-limit file becomes 413 instead of a 500. */
async function readUploadedFile(
  req: FastifyRequest,
): Promise<{ file: MultipartFile; buffer: Buffer; fields: Record<string, unknown> | undefined }> {
  if (!req.isMultipart()) {
    throw new BadRequestException('Request must be multipart/form-data');
  }
  const file = await req.file();
  if (!file) {
    throw new BadRequestException('No file uploaded');
  }
  try {
    const buffer = await file.toBuffer();
    return { file, buffer, fields: file.fields as Record<string, unknown> | undefined };
  } catch (error) {
    if ((error as { code?: unknown }).code === 'FST_REQ_FILE_TOO_LARGE') {
      throw new PayloadTooLargeException(
        `Image file is larger than ${MEDIA_MAX_UPLOAD_BYTES / 1024 / 1024} MB`,
      );
    }
    throw error;
  }
}

// Bulk conversion sends one request per file (up to 50 per batch); the public 100/min limit
// would stop an admin mid-batch. Every route here also requires an admin session.
@Throttle({ default: { limit: 300, ttl: 60_000 } })
@Controller('admin/media')
@UseGuards(AuthGuard, RolesGuard)
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Get()
  @Roles('owner', 'manager', 'staff')
  async listMedia(
    @Query('search') search?: string,
    @Query('folder') folder?: string,
    @Query('assetRole') assetRole?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ): Promise<ListMediaResponse> {
    return this.mediaService.listMedia({
      search,
      folder,
      assetRole,
      page: page ? Number.parseInt(page, 10) : undefined,
      limit: limit ? Number.parseInt(limit, 10) : undefined,
    });
  }

  @Post('upload')
  @Roles('owner', 'manager')
  async uploadMedia(@Req() req: FastifyRequest): Promise<ProcessedMediaResult> {
    const { file: data, buffer, fields } = await readUploadedFile(req);
    const folder = readMultipartFieldValue(fields, 'folder') || 'products';
    const rawRole = readMultipartFieldValue(fields, 'assetRole');
    const displayName = readMultipartFieldValue(fields, 'displayName');
    const altText = readMultipartFieldValue(fields, 'altText');
    const tags = parseMultipartTags(readMultipartFieldValue(fields, 'tags'));

    const validFolders: readonly MediaFolder[] = ['products', 'brands', 'banners'];
    const targetFolder: MediaFolder = validFolders.includes(folder as MediaFolder)
      ? (folder as MediaFolder)
      : 'products';

    const validRoles: readonly MediaAssetRole[] = ['thumbnail', 'gallery', 'general'];
    const targetRole: MediaAssetRole | undefined = validRoles.includes(rawRole as MediaAssetRole)
      ? (rawRole as MediaAssetRole)
      : undefined;

    return this.mediaService.processAndUploadImage(buffer, data.mimetype, targetFolder, {
      originalFileName: data.filename,
      displayName,
      altText,
      assetRole: targetRole,
      tags,
    });
  }

  /**
   * Bulk converter: converts one file into a draft asset (WebP master + copies). Retrying with
   * the same batchId/clientId returns the same draft. Drafts are saved or discarded per batch.
   */
  @Post('convert')
  @Roles('owner', 'manager')
  async convertMedia(@Req() req: FastifyRequest): Promise<ProcessedMediaResult> {
    const { file, buffer, fields } = await readUploadedFile(req);
    const parsed = MediaConvertFieldsSchema.safeParse({
      batchId: readMultipartFieldValue(fields, 'batchId'),
      clientId: readMultipartFieldValue(fields, 'clientId'),
      folder: readMultipartFieldValue(fields, 'folder') || undefined,
      assetRole: readMultipartFieldValue(fields, 'assetRole') || undefined,
      tags: parseMultipartTags(readMultipartFieldValue(fields, 'tags')),
      displayName: readMultipartFieldValue(fields, 'displayName') || undefined,
      altText: readMultipartFieldValue(fields, 'altText') || undefined,
    });
    if (!parsed.success) {
      throw new BadRequestException({
        message: parsed.error.issues[0]?.message ?? 'Invalid convert request',
        errors: parsed.error.issues.map((issue) => ({
          field: String(issue.path[0] ?? 'form'),
          message: issue.message,
        })),
      });
    }
    const { batchId, clientId, folder, assetRole, tags, displayName, altText } = parsed.data;
    return this.mediaService.convertToDraft(
      buffer,
      file.mimetype,
      folder,
      { originalFileName: file.filename, displayName, altText, assetRole, tags },
      { batchId, clientId },
    );
  }

  /** Saves the batch's drafts (all, or `ids`) to the library. */
  @Post('batches/:batchId/commit')
  @Roles('owner', 'manager')
  async commitBatch(
    @Param('batchId', ParseUUIDPipe) batchId: string,
    @Body(new ZodValidationPipe(MediaBatchSelectionSchema)) body: MediaBatchSelection,
  ): Promise<{ committed: number }> {
    return this.mediaService.commitBatch(batchId, body.ids);
  }

  /** Deletes the batch's unsaved drafts (all, or `ids`); saved assets are never touched. */
  @Post('batches/:batchId/discard')
  @Roles('owner', 'manager')
  async discardBatch(
    @Param('batchId', ParseUUIDPipe) batchId: string,
    @Body(new ZodValidationPipe(MediaBatchSelectionSchema)) body: MediaBatchSelection,
  ): Promise<{ discarded: number }> {
    return this.mediaService.discardBatch(batchId, body.ids);
  }

  @Patch(':id')
  @Roles('owner', 'manager')
  async updateMedia(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateMediaSchema)) dto: UpdateMediaDto,
  ): Promise<ProcessedMediaResult> {
    return this.mediaService.updateMedia(id, dto);
  }

  @Delete(':id')
  @Roles('owner', 'manager')
  async deleteMedia(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ deleted: boolean; id: string }> {
    return this.mediaService.deleteMedia(id);
  }
}
