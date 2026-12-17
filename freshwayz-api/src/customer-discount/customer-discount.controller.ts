import { Controller } from '@nestjs/common';
// Get, Post, Body, Patch, Param, Delete, Query were only used by the disabled stub routes below.
import { ApiTags } from '@nestjs/swagger';
// import { ApiOperation, ApiQuery } from '@nestjs/swagger';
import { CustomerDiscountService } from './customer-discount.service';
// import { CreateCustomerDiscountDto } from './dto/create-customer-discount.dto';
// import { UpdateCustomerDiscountDto } from './dto/update-customer-discount.dto';
// import { RangeDTO } from 'src/helpers/pagination/dto/range.dto';

// -----------------------------------------------------------------------------
// ALL ROUTES DISABLED ON 17-Dec-2026 (security clean-up, audit finding L6)
//
// Why: every /customer-discount route was an empty NestJS-generated stub. They were
// PUBLIC, the request DTOs are empty, and the service only returns placeholder text
// ("This action adds/returns/updates/removes ...") or an always-empty list. Nothing
// is read or saved. No admin website page, mobile app screen or other API code uses
// them. They now return 404. The service, DTOs and entity are kept, so the feature
// can be built later. When real logic is added, protect write routes with
//   @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles('Admin', 'Super Admin')
// -----------------------------------------------------------------------------
@ApiTags('Customer Discount')
@Controller('customer-discount')
export class CustomerDiscountController {
  constructor(private readonly customerDiscountService: CustomerDiscountService) {}

  // @Post()
  // create(@Body() createCustomerDiscountDto: CreateCustomerDiscountDto) {
  //   return this.customerDiscountService.create(createCustomerDiscountDto);
  // }

  // @Get()
  // @ApiOperation({ summary: 'Get all customer discounts with pagination' })
  // @ApiQuery({ name: 'page', required: false, type: Number })
  // @ApiQuery({ name: 'limit', required: false, type: Number })
  // findAll(@Query() dto: RangeDTO) {
  //   return this.customerDiscountService.findAll(dto);
  // }

  // @Get(':id')
  // findOne(@Param('id') id: string) {
  //   return this.customerDiscountService.findOne(+id);
  // }

  // @Patch(':id')
  // update(@Param('id') id: string, @Body() updateCustomerDiscountDto: UpdateCustomerDiscountDto) {
  //   return this.customerDiscountService.update(+id, updateCustomerDiscountDto);
  // }

  // @Delete(':id')
  // remove(@Param('id') id: string) {
  //   return this.customerDiscountService.remove(+id);
  // }
}
