import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  ParseIntPipe,
  Query,
  UseGuards,
  Req,
  ForbiddenException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { RangeDTO } from 'src/helpers/pagination/dto/range.dto';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { Order } from './entities/order.entity';
import { OrderService } from './orders.service';
import { CreateNewOrderDto } from './dto/create-new-order.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { PlaceOrderFromProductListDto } from './dto/place-order-from-product-list.dto';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';

function extractUserFromRequest(req: any): any {
  if (req?.user) return req.user;
  const authHeader = req?.headers?.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const parts = authHeader.split(' ')[1].split('.');
      if (parts.length === 3) {
        return JSON.parse(Buffer.from(parts[1], 'base64').toString());
      }
    } catch {}
  }
  return null;
}

@ApiTags('orders')
@Controller('orders')
export class OrderController {
  constructor(private readonly orderService: OrderService) { }

  @Post('place-from-product-list')
  @ApiOperation({ summary: 'Create order from customer product list' })
  @ApiResponse({ status: 201, description: 'Order created from product list' })
  placeOrderFromProductList(
    @Body() dto: PlaceOrderFromProductListDto,
    @Req() req: any,
  ) {
    const user = extractUserFromRequest(req);
    if (user?.role?.toLowerCase() === 'guest') {
      throw new ForbiddenException('Guest users cannot place orders. Please log in with a registered account.');
    }
    return this.orderService.placeOrderFromProductList(dto, user);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new order with listed items' })
  @ApiResponse({ status: 201, description: 'Order created successfully' })
  createNew(
    @Body() createDto: CreateNewOrderDto,
    @Req() req: any,
  ) {
    const user = extractUserFromRequest(req);
    if (user?.role?.toLowerCase() === 'guest') {
      throw new ForbiddenException('Guest users cannot place orders. Please log in with a registered account.');
    }
    return this.orderService.createNew(createDto, user);
  }

  @Patch(':id/status')
  async updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateOrderStatusDto,
  ): Promise<Order> {
    return this.orderService.updateStatus(id, dto);
  }

  @Get('customer/:customerId')
  @ApiOperation({ summary: 'Get all orders for a specific customer with pagination' })
  @ApiResponse({ status: 200, description: 'Orders retrieved successfully' })
  getOrdersByCustomerId(
    @Param('customerId', ParseIntPipe) customerId: number,
    @Query() dto: RangeDTO,
    @Req() req: any,
  ) {
    const user = extractUserFromRequest(req);
    if (user?.role?.toLowerCase() === 'customer' && user?.profileId !== customerId) {
      throw new ForbiddenException('You can only view your own orders');
    }
    return this.orderService.findByCustomerId(customerId, dto);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new order' })
  @ApiResponse({ status: 201, type: Order })
  create(@Body() createOrderDto: CreateOrderDto) {
    return this.orderService.create(createOrderDto);
  }

  // SECURED 17-Dec-2026 (audit findings C4 / C5): was public and listed every order with
  // customer name, phone and address. Now:
  //   - Admin / Super Admin: all orders, filters as before
  //   - Vendor: ONLY their own orders (vendorId is forced to the vendor's own id; the
  //     vendor website Order Report already sends its own vendorId, so it keeps working)
  //   - no token -> 401, customer/guest -> 403 (the mobile app does not call this route)
  @Get()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Vendor')
  @ApiOperation({ summary: 'Get all orders with optional filters and pagination' })
  @ApiResponse({ status: 200, description: 'Paginated orders' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'customerId', required: false })
  @ApiQuery({ name: 'vendorId', required: false })
  @ApiQuery({ name: 'communityId', required: false })
  @ApiQuery({ name: 'orderStatus', required: false })
  @ApiQuery({ name: 'paymentStatus', required: false })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  @ApiQuery({ name: 'deliveryDate', required: false })
  async findAll(
    @Query() dto: RangeDTO,
    @Query('customerId') customerId?: number,
    @Query('vendorId') vendorId?: number,
    @Query('communityId') communityId?: number,
    @Query('orderStatus') orderStatus?: string,
    @Query('paymentStatus') paymentStatus?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('deliveryDate') deliveryDate?: string,
    @Req() req?: any,
  ) {
    const isVendor = req?.user?.role?.toLowerCase() === 'vendor';
    return this.orderService.findAll({
      page: dto.page,
      limit: dto.limit,
      customerId,
      // Vendors always see only their own orders, whatever vendorId they send.
      vendorId: isVendor ? Number(req.user.profileId) : vendorId,
      communityId,
      orderStatus,
      paymentStatus,
      startDate,
      endDate,
      deliveryDate,
    });
  }

  // SECURED 17-Dec-2026 (audit finding C4): was public (any order with customer details).
  // Now Admin (any order) or a Vendor whose order it is (order vendor, or one of the
  // order's products belongs to them). No token -> 401, customer/guest -> 403.
  // Not used by the mobile app or the website.
  @Get(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Vendor')
  @ApiOperation({ summary: 'Get order by ID' })
  @ApiResponse({ status: 200, type: Order })
  async findOne(@Param('id') id: string, @Req() req: any) {
    if (req.user?.role?.toLowerCase() === 'vendor') {
      await this.orderService.assertVendorCanAccessOrder(+id, Number(req.user.profileId));
    }
    return this.orderService.findOne(+id);
  }

  // SECURED 17-Dec-2026 (audit finding C4): was public. Now Admin, or a Vendor who owns the
  // subscription plan. No token -> 401, customer/guest -> 403. Not used by the app or website.
  @Get('vendor-service-plan/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Vendor')
  @ApiOperation({ summary: 'Get order by vendor service plan ID' })
  @ApiResponse({ status: 200, type: Order })
  async findOneByVendorServicePlan(
    @Param('id', ParseIntPipe) id: number,
    @Query('customerId', ParseIntPipe) customerId: number,
    @Req() req: any,
  ) {
    if (req.user?.role?.toLowerCase() === 'vendor') {
      await this.orderService.assertVendorOwnsPlan(id, Number(req.user.profileId));
    }
    return this.orderService.findOneByVendorServicePlan(id, customerId);
  }

  // SECURED 17-Dec-2026 (audit findings C3 / C4): was public and could change grandTotal.
  // Now Admin / Super Admin only, and grandTotal / items / customer / vendor / community
  // can no longer be changed (see UpdateOrderDto). Not used by the app or website.
  @Patch(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin')
  @ApiOperation({ summary: 'Update order by ID' })
  @ApiResponse({ status: 200, type: Order })
  update(@Param('id') id: string, @Body() updateOrderDto: UpdateOrderDto) {
    return this.orderService.update(+id, updateOrderDto);
  }

  // SECURED 17-Dec-2026 (audit finding C4): was public (anyone could soft-delete any order).
  // Now Admin / Super Admin only. Not used by the app or website.
  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin')
  @ApiOperation({ summary: 'Soft delete order by ID' })
  remove(@Param('id') id: string) {
    return this.orderService.remove(+id);
  }

  // SECURED 17-Dec-2026 (audit finding C4): was public and returned a vendor's orders with
  // customer name, phone and address. Now Admin (any vendor) or the vendor themself
  // (own vendorId only; other ids -> 403). No token -> 401, customer/guest -> 403.
  @Get('vendor/:vendorId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Vendor')
  @ApiOperation({ summary: 'Get orders by vendor ID with pagination' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  getOrdersByVendor(
    @Param('vendorId') vendorId: string,
    @Query() dto: RangeDTO,
    @Req() req: any,
  ) {
    if (req.user?.role?.toLowerCase() === 'vendor' && Number(req.user?.profileId) !== +vendorId) {
      throw new ForbiddenException('You can only view orders for your own vendor account');
    }
    return this.orderService.getOrdersByVendor(+vendorId, dto);
  }

  // SECURED 17-Dec-2026 (audit finding C4): was public and returned pending orders (with
  // customer details) for any product. Now Admin (any product) or a Vendor for products
  // they own (other products -> 403). No token -> 401, customer/guest -> 403.
  // Used by the admin/vendor website Products page (sends the token via axios).
  @Get('pending-by-product/:productId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Vendor')
  @ApiOperation({ summary: 'Get all pending/active orders for a specific product with pagination' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getPendingByProductId(
    @Param('productId', ParseIntPipe) productId: number,
    @Query() dto: RangeDTO,
    @Req() req: any,
  ) {
    return this.orderService.findPendingByProductId(productId, dto, req.user);
  }
}
