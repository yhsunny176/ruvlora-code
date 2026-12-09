import { Module } from '@nestjs/common';
import { OrdersModule } from '../orders/orders.module';
import {
  ReviewsAdminController,
  ReviewsFeaturedController,
  ReviewsPublicController,
} from './reviews.controller';
import { ReviewsService } from './reviews.service';

@Module({
  imports: [OrdersModule],
  controllers: [ReviewsPublicController, ReviewsFeaturedController, ReviewsAdminController],
  providers: [ReviewsService],
})
export class ReviewsModule {}
