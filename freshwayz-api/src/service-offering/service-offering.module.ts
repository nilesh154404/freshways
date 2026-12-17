import { Module } from '@nestjs/common';
import { ServiceOfferingService } from './service-offering.service';
import { ServiceOfferingController } from './service-offering.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ServiceOffering } from './entities/service-offering.entity';
import { AuthModule } from 'src/auth/auth.module';

@Module({
  // AuthModule provides JwtAuthGuard / RolesGuard (write routes are Admin-only, 17-Dec-2026)
  imports: [TypeOrmModule.forFeature([ServiceOffering]), AuthModule],
  controllers: [ServiceOfferingController],
  providers: [ServiceOfferingService],
})
export class ServiceOfferingModule { }
