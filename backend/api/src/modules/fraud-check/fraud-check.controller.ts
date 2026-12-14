import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import {
  FraudCheckLookupSchema,
  FraudCheckSettingsSchema,
  type FraudCheckLookup,
  type FraudCheckSettings,
} from '@ruvlora/shared';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Can } from '../auth/can.decorator';
import { PermissionsGuard } from '../permissions/permissions.guard';
import { Roles, type AuthenticatedUser } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { clientIp } from '../../common/client-ip';
import { FraudCheckService } from './fraud-check.service';

/** Manual courier re-check, phone lookup and the owner's risk thresholds (spec/SPEC-courier-fraud-check.md). */
@Controller('admin')
@UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
export class FraudCheckController {
  constructor(private readonly fraudCheckService: FraudCheckService) {}

  @Post('orders/:id/fraud-check')
  @HttpCode(200)
  @Roles('owner', 'manager', 'staff')
  @Can('fraudCheck.order')
  recheck(@Param('id', ParseUUIDPipe) id: string) {
    return this.fraudCheckService.recheck(id);
  }

  /** Fraud Checker page: courier history for any phone (not stored). */
  @Post('fraud-check/lookup')
  @HttpCode(200)
  @Roles('owner', 'manager', 'staff')
  @Can('fraudCheck.lookup')
  lookup(@Body(new ZodValidationPipe(FraudCheckLookupSchema)) body: FraudCheckLookup) {
    return this.fraudCheckService.lookup(body.phone);
  }

  @Get('fraud-check/settings')
  @Roles('owner', 'manager', 'staff')
  @Can('fraudCheck.settingsView')
  getSettings() {
    return this.fraudCheckService.getSettingsView();
  }

  @Put('fraud-check/settings')
  @Roles('owner')
  updateSettings(
    @Body(new ZodValidationPipe(FraudCheckSettingsSchema)) body: FraudCheckSettings,
    @Req() req: FastifyRequest & { user: AuthenticatedUser },
  ) {
    return this.fraudCheckService.updateSettings(body, req.user.id, clientIp(req));
  }
}
