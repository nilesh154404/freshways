import { Controller, Get, Post, Body, Patch, Param, Delete, Query, UseGuards, Req, ForbiddenException } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags, ApiQuery } from '@nestjs/swagger';
import { SubscriptionService } from './subscription.service';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { UpdateSubscriptionDto } from './dto/update-subscription.dto';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { RangeDTO } from 'src/helpers/pagination/dto/range.dto';

// 17-Dec-2026 (audit finding H8): customer routes below already required a Customer token,
// but any customer could act on ANOTHER customer's subscriptions. A customer may now only use
// their OWN customer id. Normal tokens carry it in `profileId`; Google tokens in `sub`.
function assertOwnCustomer(req: any, customerId: number | undefined) {
  const ownId = Number(req.user?.profileId ?? req.user?.sub);
  if (!Number.isFinite(ownId) || ownId !== Number(customerId)) {
    throw new ForbiddenException('You can only access your own subscriptions');
  }
}

@ApiTags('Subscriptions')
@Controller('subscriptions')
export class SubscriptionController {
  constructor(private readonly subscriptionService: SubscriptionService) {}

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Customer')
  @ApiOperation({ summary: 'Create a new subscription (Customer only)' })
  @ApiResponse({ status: 201, description: 'Subscription created successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden — Guest users cannot subscribe' })
  // 17-Dec-2026 (audit finding H8): a customer may only create a subscription for THEMSELF
  // (customerId must be their own id, others -> 403). Not used by the mobile app.
  create(@Body() dto: CreateSubscriptionDto, @Req() req: any) {
    assertOwnCustomer(req, dto.customerId);
    return this.subscriptionService.create(dto);
  }

  // SECURED 17-Dec-2026 (audit finding C5): was public and returned every subscription with
  // full customer details and vendor bank details. Now:
  //   - Admin / Super Admin: all subscriptions (unchanged)
  //   - Vendor: only subscriptions to THEIR OWN plans (the vendor website "View customers"
  //     button calls this route and filters by plan, so it keeps working)
  //   - no token -> 401, customer/guest -> 403
  @Get()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Vendor')
  @ApiOperation({ summary: 'Get all subscriptions with pagination (Admin: all, Vendor: own plans only)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  findAll(@Query() dto: RangeDTO, @Req() req: any) {
    const isVendor = req.user?.role?.toLowerCase() === 'vendor';
    return this.subscriptionService.findAll(dto, isVendor ? Number(req.user?.profileId) : undefined);
  }

  // SECURED 17-Dec-2026 (audit finding C5): was public and returned any subscription with
  // full customer details. Now:
  //   - Admin / Super Admin: any subscription
  //   - Customer: only their own subscription
  //   - Vendor: only subscriptions to their own plan
  //   - no token -> 401, guest / anyone else -> 403
  // Not used by the mobile app or the website.
  @Get(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Customer', 'Vendor')
  @ApiOperation({ summary: 'Get subscription by ID' })
  async findOne(@Param('id') id: string, @Req() req: any) {
    const subscription = await this.subscriptionService.findOne(+id);
    const role = req.user?.role?.toLowerCase();
    if (role === 'customer') {
      assertOwnCustomer(req, subscription.customer?.id);
    } else if (role === 'vendor' && subscription.plan?.vendor?.id !== Number(req.user?.profileId)) {
      throw new ForbiddenException('You can only view subscriptions to your own plans');
    }
    return subscription;
  }

  @Patch(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Customer')
  @ApiOperation({ summary: 'Update a subscription (Customer only)' })
  // 17-Dec-2026 (audit finding H8): only the subscription's own customer may update it (others -> 403).
  async update(@Param('id') id: string, @Body() dto: UpdateSubscriptionDto, @Req() req: any) {
    const existing = await this.subscriptionService.findOne(+id);
    assertOwnCustomer(req, existing.customer?.id);
    return this.subscriptionService.update(+id, dto);
  }

  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Customer')
  @ApiOperation({ summary: 'Cancel a subscription (Customer only)' })
  // 17-Dec-2026 (audit finding H8): only the subscription's own customer may cancel it (others -> 403).
  async remove(@Param('id') id: string, @Req() req: any) {
    const existing = await this.subscriptionService.findOne(+id);
    assertOwnCustomer(req, existing.customer?.id);
    return this.subscriptionService.remove(+id);
  }

  // 🔹 Customer-specific routes
  @Get('customer/:customerId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Customer')
  @ApiOperation({ summary: 'Get subscriptions for a customer (Customer only) with pagination' })
  @ApiResponse({ status: 403, description: 'Forbidden — Guest users cannot view personal subscriptions' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  // 17-Dec-2026 (audit finding H8): own customerId only (others -> 403).
  getByCustomer(
    @Param('customerId') customerId: string,
    @Query() dto: RangeDTO,
    @Req() req: any,
    @Query('active') active?: string,
  ) {
    assertOwnCustomer(req, +customerId);
    const onlyActive = active === 'true';
    return this.subscriptionService.findByCustomer(+customerId, onlyActive, dto);
  }

  // SECURED 17-Dec-2026 (audit finding C5): was public. Now Admin (any vendor) or the
  // vendor themself (own vendorId only; other ids -> 403). No token -> 401, customer/guest -> 403.
  @Get('vendor/:vendorId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Vendor')
  @ApiOperation({ summary: 'Get subscriptions for a vendor with pagination' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  getByVendor(
    @Param('vendorId') vendorId: string,
    @Query() dto: RangeDTO,
    @Req() req: any,
    @Query('active') active?: string,
  ) {
    if (req.user?.role?.toLowerCase() === 'vendor' && Number(req.user?.profileId) !== +vendorId) {
      throw new ForbiddenException('You can only view subscriptions for your own vendor account');
    }
    const onlyActive = active === 'true';
    return this.subscriptionService.findByVendor(+vendorId, onlyActive, dto);
  }

  @Get('customer/:customerId/vendor/:vendorId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Customer')
  @ApiOperation({ summary: 'Get subscriptions for a customer+vendor combo (Customer only) with pagination' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  // 17-Dec-2026 (audit finding H8): own customerId only (others -> 403).
  getByCustomerAndVendor(
    @Param('customerId') customerId: string,
    @Param('vendorId') vendorId: string,
    @Query() dto: RangeDTO,
    @Req() req: any,
    @Query('active') active?: string,
  ) {
    assertOwnCustomer(req, +customerId);
    const onlyActive = active === 'true';
    return this.subscriptionService.findByCustomerAndVendor(
      +customerId,
      +vendorId,
      onlyActive,
      dto,
    );
  }
}
