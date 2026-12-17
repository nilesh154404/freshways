import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { Order } from '../orders/entities/order.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { Customer } from '../customer/entities/customer.entity';
import { Subscription } from '../subscription/entities/subscription.entity';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Order, Vendor, Customer, Subscription]),
    AuthModule, // provides JwtAuthGuard / RolesGuard (report export is Admin-only)
  ],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
