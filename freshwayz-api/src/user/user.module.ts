import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserService } from './user.service';
import { UserController } from './user.controller';
import { User } from './entities/user.entity';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { Customer } from 'src/customer/entities/customer.entity';
import { Product } from 'src/products/entities/product.entity';
import { Order } from 'src/orders/entities/order.entity';
import { Auth } from 'src/auth/entities/auth.entity';
import { AuthModule } from 'src/auth/auth.module';

@Module({
  // AuthModule provides JwtAuthGuard / RolesGuard used to protect admin-only routes
  imports: [TypeOrmModule.forFeature([User, Vendor, Customer, Product, Order, Auth]), AuthModule],
  controllers: [UserController],
  providers: [UserService],
})
export class UserModule {}

