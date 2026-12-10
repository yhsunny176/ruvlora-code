import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { FastifyRequest } from 'fastify';
import {
  AdminReviewCreateSchema,
  AdminReviewQuerySchema,
  AdminReviewStatusSchema,
  PublicReviewsQuerySchema,
  ReviewSubmitSchema,
  type AdminReviewCreate,
  type AdminReviewQuery,
  type AdminReviewStatus,
  type PublicReviewsQuery,
  type ReviewSubmit,
} from '@ruvlora/shared';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Can } from '../auth/can.decorator';
import { PermissionsGuard } from '../permissions/permissions.guard';
import { Public, Roles, type AuthenticatedUser } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { clientIp } from '../../common/client-ip';
import { ReviewsService } from './reviews.service';

type AdminRequest = FastifyRequest & { user: AuthenticatedUser };

/** Product page reviews: approved list and the review form. */
@Controller('catalog/products/:slug/reviews')
export class ReviewsPublicController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get()
  @Public()
  async list(
    @Param('slug') slug: string,
    @Query(new ZodValidationPipe(PublicReviewsQuerySchema)) query: PublicReviewsQuery,
  ) {
    return this.reviewsService.listPublic(slug, query);
  }

  @Post()
  @Public()
  @HttpCode(202)
  @Throttle({ default: { limit: 5, ttl: 3_600_000 } })
  async submit(
    @Param('slug') slug: string,
    @Body(new ZodValidationPipe(ReviewSubmitSchema)) body: ReviewSubmit,
    @Req() req: FastifyRequest,
  ) {
    return this.reviewsService.submit(slug, body, clientIp(req));
  }
}

/** Homepage testimonials strip. */
@Controller('reviews')
export class ReviewsFeaturedController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get('featured')
  @Public()
  async featured() {
    return this.reviewsService.listFeatured();
  }
}

/** Moderation and manual entry; every route needs `reviews.manage`. Audit-logged. */
@Controller('admin/reviews')
@UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
@Roles('owner', 'manager', 'staff')
@Can('reviews.manage')
export class ReviewsAdminController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get()
  async list(@Query(new ZodValidationPipe(AdminReviewQuerySchema)) query: AdminReviewQuery) {
    return this.reviewsService.listAdmin(query);
  }

  @Post()
  async create(
    @Body(new ZodValidationPipe(AdminReviewCreateSchema)) body: AdminReviewCreate,
    @Req() req: AdminRequest,
  ) {
    return this.reviewsService.createManual(body, req.user, clientIp(req));
  }

  @Patch(':id/status')
  async setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AdminReviewStatusSchema)) body: AdminReviewStatus,
    @Req() req: AdminRequest,
  ) {
    return this.reviewsService.setStatus(id, body.status, req.user, clientIp(req));
  }

  @Delete(':id')
  async remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: AdminRequest) {
    return this.reviewsService.remove(id, req.user, clientIp(req));
  }
}
