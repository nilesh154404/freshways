import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { ServiceOfferingService } from './service-offering.service';
import { CreateServiceOfferingDto } from './dto/create-service-offering.dto';
import { UpdateServiceOfferingDto } from './dto/update-service-offering.dto';
import { RangeDTO } from 'src/helpers/pagination/dto/range.dto';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';

// SECURED 17-Dec-2026 (audit finding H5): create / update / delete were PUBLIC, so anyone
// could change the service catalogue. They are now Admin / Super Admin only
// (no token -> 401, vendor/customer/guest -> 403). The admin website Service Offerings page
// sends the admin token via axios. The two GET routes stay public (unchanged): the website
// Products page and possibly the mobile app read them.
@ApiTags('Service Offerings')
@Controller('service-offerings')
export class ServiceOfferingController {
  constructor(private readonly serviceOfferingService: ServiceOfferingService) {}

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin')
  create(@Body() dto: CreateServiceOfferingDto) {
    return this.serviceOfferingService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all service offerings with pagination' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  findAll(@Query() dto: RangeDTO) {
    return this.serviceOfferingService.findAll(dto);
  }

  @Get(':serviceCode')
  findOne(@Param('serviceCode') serviceCode: string) {
    return this.serviceOfferingService.findOne(serviceCode);
  }

  @Patch(':serviceCode')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin')
  update(
    @Param('serviceCode') serviceCode: string,
    @Body() dto: UpdateServiceOfferingDto,
  ) {
    return this.serviceOfferingService.update(serviceCode, dto);
  }

  @Delete(':serviceCode')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin')
  remove(@Param('serviceCode') serviceCode: string) {
    return this.serviceOfferingService.remove(serviceCode);
  }
}
