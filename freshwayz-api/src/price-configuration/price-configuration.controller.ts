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
import { ApiBearerAuth } from '@nestjs/swagger';
import { PriceConfigurationService } from './price-configuration.service';
import { CreatePriceConfigurationDto } from './dto/create-price-configuration.dto';
import { UpdatePriceConfigurationDto } from './dto/update-price-configuration.dto';
import { RangeDTO } from 'src/helpers/pagination/dto/range.dto';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';

// SECURED 17-Dec-2026 (audit finding H5): create / update / delete were PUBLIC, so anyone
// could change pricing configuration values. They are now Admin / Super Admin only
// (no token -> 401, vendor/customer/guest -> 403). The two GET routes stay public
// (unchanged) because the mobile app may read configuration values.
@Controller('price-configurations')
export class PriceConfigurationController {
  constructor(
    private readonly priceConfigurationService: PriceConfigurationService,
  ) {}

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin')
  create(@Body() dto: CreatePriceConfigurationDto) {
    return this.priceConfigurationService.create(dto);
  }

  @Get()
  findAll(@Query() dto: RangeDTO) {
    return this.priceConfigurationService.findAll(dto);
  }

  @Get(':label')
  findOne(@Param('label') label: string) {
    return this.priceConfigurationService.findOne(label);
  }

  @Patch(':label')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin')
  update(
    @Param('label') label: string,
    @Body() dto: UpdatePriceConfigurationDto,
  ) {
    return this.priceConfigurationService.update(label, dto);
  }

  @Delete(':label')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin')
  remove(@Param('label') label: string) {
    return this.priceConfigurationService.remove(label);
  }
}
