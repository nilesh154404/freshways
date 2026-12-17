import { Controller } from '@nestjs/common';
// Get, Post, Body, Patch, Param, Delete, Query were only used by the disabled stub routes below.
import { CustomerRequestedProductsService } from './customer-requested-products.service';
// import { CreateCustomerRequestedProductDto } from './dto/create-customer-requested-product.dto';
// import { UpdateCustomerRequestedProductDto } from './dto/update-customer-requested-product.dto';
// import { RangeDTO } from 'src/helpers/pagination/dto/range.dto';

// -----------------------------------------------------------------------------
// ALL ROUTES DISABLED ON 17-Dec-2026 (security clean-up, audit finding L6)
//
// Why: every /customer-requested-products route was an empty NestJS-generated stub.
// They were PUBLIC, the request DTOs are empty, and the service only returns
// placeholder text or an always-empty list. Nothing is read or saved. No admin website
// page, mobile app screen or other API code uses them. They now return 404.
// The service, DTOs and entity are kept, so the feature can be built later.
// When real logic is added, require login (customer creates own request, admin manages).
// -----------------------------------------------------------------------------
@Controller('customer-requested-products')
export class CustomerRequestedProductsController {
  constructor(private readonly customerRequestedProductsService: CustomerRequestedProductsService) {}

  // @Post()
  // create(@Body() createCustomerRequestedProductDto: CreateCustomerRequestedProductDto) {
  //   return this.customerRequestedProductsService.create(createCustomerRequestedProductDto);
  // }

  // @Get()
  // findAll(@Query() dto: RangeDTO) {
  //   return this.customerRequestedProductsService.findAll(dto);
  // }

  // @Get(':id')
  // findOne(@Param('id') id: string) {
  //   return this.customerRequestedProductsService.findOne(+id);
  // }

  // @Patch(':id')
  // update(@Param('id') id: string, @Body() updateCustomerRequestedProductDto: UpdateCustomerRequestedProductDto) {
  //   return this.customerRequestedProductsService.update(+id, updateCustomerRequestedProductDto);
  // }

  // @Delete(':id')
  // remove(@Param('id') id: string) {
  //   return this.customerRequestedProductsService.remove(+id);
  // }
}
