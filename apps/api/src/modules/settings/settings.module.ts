import { Module } from '@nestjs/common';
import { SettingsController } from './settings.controller';
import { DeliveryZonesService } from './delivery-zones.service';
import { SettingsService } from './settings.service';
import { RedirectsService } from './redirects.service';

@Module({
  controllers: [SettingsController],
  providers: [DeliveryZonesService, SettingsService, RedirectsService],
  exports: [DeliveryZonesService, SettingsService, RedirectsService],
})
export class SettingsModule {}
