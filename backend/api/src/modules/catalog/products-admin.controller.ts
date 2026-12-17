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
  ParseUUIDPipe,
  ForbiddenException,
} from '@nestjs/common';
import { ProductsService, withoutCost } from './products.service';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { CurrentUser, Roles, type AuthenticatedUser } from '../auth/roles.decorator';
import { Can } from '../auth/can.decorator';
import { PermissionsGuard } from '../permissions/permissions.guard';
import { PermissionsService } from '../permissions/permissions.service';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  AdminProductBulkImportSchema,
  type AdminProductBulkImport,
  AdminProductBulkStatusSchema,
  AdminProductListQuerySchema,
  type AdminProductBulkStatus,
  type AdminProductListQuery,
  ProductInformationCreateSchema,
  ProductInformationUpdateSchema,
  ProductWorkspaceSaveSchema,
  type ProductInformationCreate,
  type ProductInformationUpdate,
  type ProductWorkspaceSave,
  type PermissionKey,
} from '@ruvlora/shared';

@Controller('admin/products')
@UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
@Roles('owner', 'manager', 'staff')
// Reads need products.view; write routes override with their own key (handler wins).
@Can('products.view')
export class ProductsAdminController {
  constructor(
    private readonly productsService: ProductsService,
    private readonly permissions: PermissionsService,
  ) {}

  private async has(user: AuthenticatedUser, key: PermissionKey): Promise<boolean> {
    if (user.role === 'owner') return true;
    if (user.role !== 'manager' && user.role !== 'staff') return false;
    return (await this.permissions.forAdmin({ id: user.id, role: user.role })).includes(key);
  }

  private seesCost(user: AuthenticatedUser): Promise<boolean> {
    return this.has(user, 'products.costPrice');
  }

  /**
   * Moving a product between draft and live needs `products.publish` (never staff, owner rule
   * 2026-12-15). Editing a live product and keeping it live does not. `id` absent = new product.
   */
  private async assertCanSetLive(
    user: AuthenticatedUser,
    live: boolean | undefined,
    id?: string,
  ): Promise<void> {
    if (live === undefined || (await this.has(user, 'products.publish'))) return;
    const liveNow = id ? await this.productsService.getAdminProductIsActive(id) : false;
    if (liveNow === null || liveNow === live) return; // missing product: the save answers 404
    throw new ForbiddenException(
      live
        ? "You don't have permission to publish products. Ask an owner or manager."
        : "You don't have permission to unpublish products. Ask an owner or manager.",
    );
  }

  /** Strips purchase price from the response unless the caller holds `products.costPrice`. */
  private async scoped<T>(user: AuthenticatedUser, result: Promise<T>): Promise<T> {
    const [value, sees] = await Promise.all([result, this.seesCost(user)]);
    return sees ? value : withoutCost(value);
  }

  @Get()
  async listProducts(
    @Query(new ZodValidationPipe(AdminProductListQuerySchema)) query: AdminProductListQuery,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.scoped(user, this.productsService.listAdminProducts(query));
  }

  @Get('stats')
  async getProductStats() {
    return this.productsService.getAdminProductStats();
  }

  @Patch('bulk-status')
  @Can('products.publish')
  async bulkSetStatus(
    @Body(new ZodValidationPipe(AdminProductBulkStatusSchema)) dto: AdminProductBulkStatus,
  ) {
    return this.productsService.bulkSetAdminProductStatus(dto);
  }

  @Post('bulk-import')
  @Can('products.import')
  async bulkImport(
    @Body(new ZodValidationPipe(AdminProductBulkImportSchema)) dto: AdminProductBulkImport,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.productsService.bulkImportAdminProducts(dto, {
      keepCost: !(await this.seesCost(user)),
    });
  }

  @Get(':id')
  async getProductById(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.scoped(user, this.productsService.getAdminProductById(id));
  }

  @Post('workspace')
  @Can('products.edit')
  async createProductWorkspace(
    @Body(new ZodValidationPipe(ProductWorkspaceSaveSchema)) dto: ProductWorkspaceSave,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.saveWorkspace(user, dto);
  }

  @Patch(':id/workspace')
  @Can('products.edit')
  async updateProductWorkspace(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ProductWorkspaceSaveSchema)) dto: ProductWorkspaceSave,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.saveWorkspace(user, dto, id);
  }

  private async saveWorkspace(user: AuthenticatedUser, dto: ProductWorkspaceSave, id?: string) {
    await this.assertCanSetLive(user, dto.saveMode === 'publish', id);
    const sees = await this.seesCost(user);
    const saved = await this.productsService.saveAdminProductWorkspace(dto, id, {
      keepCost: !sees,
    });
    return sees ? saved : withoutCost(saved);
  }

  @Post()
  @Can('products.edit')
  async createProductInformation(
    @Body(new ZodValidationPipe(ProductInformationCreateSchema)) dto: ProductInformationCreate,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.assertCanSetLive(user, dto.isActive);
    return this.scoped(user, this.productsService.createAdminProductInformation(dto));
  }

  @Patch(':id')
  @Can('products.edit')
  async updateProductInformation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ProductInformationUpdateSchema)) dto: ProductInformationUpdate,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.assertCanSetLive(user, dto.isActive, id);
    return this.scoped(user, this.productsService.updateAdminProductInformation(id, dto));
  }

  @Delete(':id')
  @Can('products.edit')
  async deleteProduct(@Param('id', ParseUUIDPipe) id: string) {
    return this.productsService.deleteAdminProduct(id);
  }
}
