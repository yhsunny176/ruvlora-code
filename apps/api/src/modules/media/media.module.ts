import { Module } from '@nestjs/common';
import { MediaService } from './media.service';
import { R2StorageClient } from './r2-storage.client';
import { MediaController } from './media.controller';

@Module({
  controllers: [MediaController],
  providers: [MediaService, R2StorageClient],
  exports: [MediaService, R2StorageClient],
})
export class MediaModule {}
