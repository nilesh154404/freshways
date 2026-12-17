import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Req, ForbiddenException, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { VendorService } from './vendor.service';
import { CreateVendorDto } from './dto/create-vendor.dto';
import { UpdateVendorDto } from './dto/update-vendor.dto';
import { UpdateVendorProfileDto } from './dto/update-vendor-profile.dto';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { RangeDTO } from 'src/helpers/pagination/dto/range.dto';
import { OptionalJwtAuthGuard } from 'src/auth/guards/optional-jwt-auth.guard';
import { instanceToPlain } from 'class-transformer';
import { VENDOR_PRIVATE_GROUP } from './entities/vendor.entity';

// 17-Dec-2026 (audit finding C5): bank details (bankName, accountNumber, ifscCode) and the
// vendor's order list are private (see Vendor entity). They are returned only to an Admin,
// or to the vendor themself for their own record. Everyone else (mobile app, public website,
// other vendors) gets the vendor without them.
const isAdminUser = (req: any) => ['admin', 'super admin'].includes(req.user?.role?.toLowerCase());
const isOwnVendor = (req: any, vendorId: number) =>
  req.user?.role?.toLowerCase() === 'vendor' && Number(req.user?.profileId) === Number(vendorId);
const withPrivateVendorFields = (data: any) => instanceToPlain(data, { groups: [VENDOR_PRIVATE_GROUP] });

@ApiTags('vendors')
@Controller('vendors')
export class VendorController {
  constructor(private readonly vendorService: VendorService) {}

  // @Post()
  // create(@Body() dto: CreateVendorDto) {
  //   return this.vendorService.create(dto);
  // }

  // Still PUBLIC (no login required). 17-Dec-2026: an Admin token additionally gets bank
  // details + each vendor's orders (admin website Vendors page order counts). Everyone else
  // gets the list without bank details and without orders (customer delivery data).
  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Get all vendors with pagination' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async findAll(@Query() dto: RangeDTO, @Req() req: any) {
    if (isAdminUser(req)) {
      return withPrivateVendorFields(await this.vendorService.findAll(dto, true));
    }
    return this.vendorService.findAll(dto, false);
  }

  // Still PUBLIC (no login required). 17-Dec-2026: bank details only for an Admin or for
  // the vendor themself (vendor website profile panel sends the vendor's token).
  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  async findOne(@Param('id') id: string, @Req() req: any) {
    const vendor = await this.vendorService.findOne(+id);
    if (isAdminUser(req) || isOwnVendor(req, +id)) {
      return withPrivateVendorFields(vendor);
    }
    return vendor;
  }

  @Patch(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Vendor')
  async update(@Param('id') id: string, @Body() dto: UpdateVendorDto, @Req() req: any) {
    const isVendor = req.user?.role?.toLowerCase() === 'vendor';
    if (isVendor && req.user?.profileId !== +id) {
      throw new ForbiddenException('You can only update your own vendor details');
    }
    // Kept as an extra safety net: userTypeId is no longer part of UpdateVendorDto
    // (removed 17-Dec-2026), so it is already stripped for every caller.
    if (isVendor) {
      delete (dto as any).userTypeId;
    }
    // Only Admin or the vendor themself reach this point, so return full details as before.
    return withPrivateVendorFields(await this.vendorService.update(+id, dto));
  }

  @Patch(':id/profile')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Vendor')
  async updateProfile(@Param('id') id: string, @Body() dto: UpdateVendorProfileDto, @Req() req: any) {
    const isVendor = req.user?.role?.toLowerCase() === 'vendor';
    if (isVendor && req.user?.profileId !== +id) {
      throw new ForbiddenException('You can only update your own vendor profile');
    }
    // Only Admin or the vendor themself reach this point; the vendor website profile panel
    // shows bank details from this response, so return full details as before.
    return withPrivateVendorFields(await this.vendorService.updateProfile(+id, dto));
  }

  @Get(':id/dashboard-stats')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Vendor')
  getDashboardStats(@Param('id') id: string, @Req() req: any) {
    const isVendor = req.user?.role?.toLowerCase() === 'vendor';
    if (isVendor && req.user?.profileId !== +id) {
      throw new ForbiddenException('You can only view your own dashboard stats');
    }
    return this.vendorService.getDashboardStats(+id);
  }

  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin')
  remove(@Param('id') id: string) {
    return this.vendorService.remove(+id);
  }
}
