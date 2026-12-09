import { Module } from '@nestjs/common';
import { BannersController, BannersPublicController } from './banners.controller';
import { BannersService } from './banners.service';

@Module({
  controllers: [BannersController, BannersPublicController],
  providers: [BannersService],
})
export class BannersModule {}
