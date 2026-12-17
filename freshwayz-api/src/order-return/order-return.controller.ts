import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, ParseIntPipe, Query, Req, ForbiddenException } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { OrderReturnService } from './order-return.service';
import { CreateOrderReturnDto } from './dto/create-order-return.dto';
import { UpdateOrderReturnDto } from './dto/update-order-return.dto';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags, ApiQuery } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { RangeDTO } from 'src/helpers/pagination/dto/range.dto';

@ApiTags('order-return')
@Controller('order-return')
@ApiBearerAuth()
export class OrderReturnController {
  constructor(private readonly orderReturnService: OrderReturnService) { }

  @Post()
  @ApiOperation({ summary: 'Create refund and cancellation request' })
  @ApiResponse({ status: 201, description: 'Request created successfully' })
  create(@Body() createOrderReturnDto: CreateOrderReturnDto) {
    return this.orderReturnService.create(createOrderReturnDto);
  }

  // SECURED 17-Dec-2026 (audit finding H4): previously ANY valid token (even the free
  // guest token) could list every refund/cancel request. Now Admin / Super Admin only
  // (vendors use GET /order-return/vendor/:vendorId). No token -> 401, others -> 403.
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin')
  @ApiOperation({ summary: 'Find all cancellation requests with pagination' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  findAll(@Query() dto: RangeDTO) {
    return this.orderReturnService.findAll(dto);
  }

  @Get('customer/:customerId')
  @ApiOperation({ summary: 'Find all requests for a specific customer with pagination' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  findByCustomerId(
    @Param('customerId', ParseIntPipe) customerId: number,
    @Query() dto: RangeDTO,
  ) {
    return this.orderReturnService.findByCustomerId(customerId, dto);
  }

  // SECURED 17-Dec-2026 (audit finding H4): previously any valid token (even guest) could read
  // any vendor's requests. Now Admin (any vendor) or the vendor themself (own vendorId only;
  // other ids -> 403). No token -> 401, customer/guest -> 403.
  @Get('vendor/:vendorId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Vendor')
  @ApiOperation({ summary: 'Find all requests for a specific vendor with pagination' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  findByVendorId(
    @Param('vendorId', ParseIntPipe) vendorId: number,
    @Query() dto: RangeDTO,
    @Req() req: any,
  ) {
    if (req.user?.role?.toLowerCase() === 'vendor' && Number(req.user?.profileId) !== vendorId) {
      throw new ForbiddenException('You can only view requests for your own vendor account');
    }
    return this.orderReturnService.findByVendorId(vendorId, dto);
  }

  // SECURED 17-Dec-2026 (audit finding H4): previously ANY valid token (even guest) could
  // read any request. Now Admin (any) or the Vendor who owns the order/product (others -> 403).
  // No token -> 401, customer/guest -> 403. Not used by the mobile app or website.
  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Vendor')
  @ApiOperation({ summary: 'Find a specific request by ID' })
  async findOne(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    await this.orderReturnService.assertVendorOwnsRequest(id, req.user);
    return this.orderReturnService.findOne(id);
  }

  // SECURED 17-Dec-2026 (audit finding H4): previously ANY valid token (even the free guest
  // token) could approve a cancellation, which also sets the order to CANCELLED. Now:
  //   - Admin / Super Admin: any request
  //   - Vendor: only requests on their own orders/products (others -> 403)
  //   - no token -> 401, customer/guest -> 403
  @Patch(':id/confirm-cancel')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Vendor')
  @ApiOperation({ summary: 'Confirm / Approve cancellation request' })
  confirmCancel(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.orderReturnService.confirmCancel(id, req.user);
  }

  // SECURED 17-Dec-2026 (audit finding H4): previously ANY valid token (even guest) could
  // edit any request. Now Admin (any) or the Vendor who owns the order/product (others -> 403).
  // No token -> 401, customer/guest -> 403. Not used by the mobile app or website.
  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Vendor')
  @ApiOperation({ summary: 'Update a specific request by ID' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateOrderReturnDto: UpdateOrderReturnDto,
    @Req() req: any,
  ) {
    await this.orderReturnService.assertVendorOwnsRequest(id, req.user);
    return this.orderReturnService.update(id, updateOrderReturnDto);
  }

  // SECURED 17-Dec-2026 (audit finding H4): previously ANY valid token (even guest) could
  // permanently delete any request. Now Admin / Super Admin only (deleting removes the
  // customer's request history, so vendors cannot do it). Not used by the app or website.
  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin')
  @ApiOperation({ summary: 'Delete a specific request by ID' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.orderReturnService.remove(id);
  }
}
