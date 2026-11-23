import { Controller, Post, UseGuards, BadRequestException, Req } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { MediaService, type ProcessedMediaResult } from './media.service';

@Controller('admin/media')
@UseGuards(AuthGuard, RolesGuard)
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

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
    const folder = (data.fields['folder'] as { value?: string })?.value || 'products';

    const validFolders = ['products', 'brands', 'banners'];
    const targetFolder = validFolders.includes(folder)
      ? (folder as 'products' | 'brands' | 'banners')
      : 'products';

    return this.mediaService.processAndUploadImage(buffer, data.mimetype, targetFolder);
  }
}
