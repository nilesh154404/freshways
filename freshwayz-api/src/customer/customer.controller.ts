import {
  Controller,
  Get,
  // Post, // only used by the disabled POST /customer route; re-add if re-enabling
  Body,
  Patch,
  Param,
  Delete,
  ParseIntPipe,
  UseGuards,
  Req,
  ForbiddenException,
  Query,
} from '@nestjs/common';
import { CustomerService } from './customer.service';
// import { CreateCustomerDto } from './dto/create-customer.dto'; // only used by the disabled POST /customer route
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags, ApiQuery } from '@nestjs/swagger';
import { Customer } from './entities/customer.entity';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { RangeDTO } from 'src/helpers/pagination/dto/range.dto';

@ApiTags('Customer')
@Controller('customer')
export class CustomerController {
  constructor(private readonly customerService: CustomerService) { }

  // ---------------------------------------------------------------------------
  // DISABLED ON 17-Dec-2026 (security fix, audit finding H5)
  //
  // Why: POST /customer was PUBLIC (no login) and created a customer record with
  // no password / login account. It was abused on 15/16-Dec-2026 to create fake
  // customers (ids 371, 372) used for test orders. Real customer sign-up goes
  // through POST /auth/register/customer (and Google login), which are unchanged.
  // Nothing in the admin panel uses this route. Now returns 404.
  // CustomerService.create() and CreateCustomerDto are kept in case they are needed.
  // If re-enabled, it must be Admin only:
  //   @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles('Admin', 'Super Admin')
  // ---------------------------------------------------------------------------
  // @Post()
  // create(@Body() createCustomerDto: CreateCustomerDto) {
  //   return this.customerService.create(createCustomerDto);
  // }

  // SECURED 17-Dec-2026 (audit finding C5): was public and returned every customer
  // (incl. soft-deleted) with email, phone, DOB, gender and address.
  // Now Admin / Super Admin token only (no token -> 401, vendor/customer/guest -> 403).
  @Get()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin')
  @ApiOperation({ summary: 'Get all customers (admin view — includes soft-deleted)' })
  @ApiResponse({ status: 200, description: 'Returns all customers. isActive and deletedAt indicate account status.' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  findAll(@Query() dto: RangeDTO) {
    return this.customerService.findAll(dto);
  }

  // SECURED 17-Dec-2026 (audit finding C5): was public, so anyone could read any
  // customer's profile by trying ids. Now:
  //   - Admin / Super Admin: any customer
  //   - Customer: only their OWN profile (other ids -> 403)
  //   - no token -> 401, vendor / guest -> 403
  @Get(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Customer')
  findOne(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    if (req.user?.role?.toLowerCase() === 'customer') {
      // Normal login tokens carry the customer id in profileId. Google-login tokens
      // have no profileId, but their `sub` is the customer id (see AuthService.googleLogin),
      // so fall back to it to keep Google users able to read their own profile.
      const ownCustomerId = req.user?.profileId ?? req.user?.sub;
      if (Number(ownCustomerId) !== id) {
        throw new ForbiddenException('You can only view your own customer details');
      }
    }
    return this.customerService.findOne(id);
  }

  @Patch(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Customer')
  @ApiOperation({ summary: 'Update customer details' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiResponse({
    status: 200,
    description: 'Customer updated successfully',
    type: Customer,
  })
  @ApiResponse({
    status: 404,
    description: 'Customer not found',
  })
  async updateCustomer(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateCustomerDto: UpdateCustomerDto,
    @Req() req: any,
  ): Promise<Customer> {
    if (req.user?.role?.toLowerCase() === 'customer' && req.user?.profileId !== id) {
      throw new ForbiddenException('You can only update your own customer details');
    }
    return this.customerService.updateCustomer(id, updateCustomerDto);
  }

  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Customer')
  @ApiOperation({
    summary: 'Soft-delete a customer account',
    description:
      'Deactivates the customer account by setting isActive=false and recording a deletedAt timestamp. ' +
      'The customer record is NOT removed from the database. Login will be blocked after this action.',
  })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiResponse({ status: 200, description: 'Account deactivated successfully' })
  @ApiResponse({ status: 404, description: 'Customer not found' })
  @ApiResponse({ status: 400, description: 'Account is already deactivated' })
  @ApiResponse({ status: 401, description: 'Unauthorized — JWT token required' })
  async remove(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
      if (req.user?.role?.toLowerCase() === 'customer' && req.user?.profileId !== id) {
        throw new ForbiddenException('You can only delete your own customer account');
      }
      return this.customerService.remove(id);
    }
  }
