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
  Req,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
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
    const isMultipart = req.isMultipart();
    if (!isMultipart) {
      throw new BadRequestException('Request must be multipart/form-data');
    }

    const data = await req.file();
    if (!data) {
      throw new BadRequestException('No file uploaded');
    }

    const buffer = await data.toBuffer();
    const fields = data.fields as Record<string, unknown> | undefined;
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
