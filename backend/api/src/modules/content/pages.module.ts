import { Module } from '@nestjs/common';
import { PagesController, PagesPublicController } from './pages.controller';
import { PagesService } from './pages.service';

@Module({
  controllers: [PagesController, PagesPublicController],
  providers: [PagesService],
})
export class PagesModule {}
