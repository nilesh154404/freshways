import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserTypeService } from './user-type.service';
import { UserTypeController } from './user-type.controller';
import { UserType } from './entities/user-type.entity';
import { AuthModule } from 'src/auth/auth.module';

@Module({
  // AuthModule provides JwtAuthGuard / RolesGuard used to protect GET /user-type
  imports: [TypeOrmModule.forFeature([UserType]), AuthModule],
  controllers: [UserTypeController],
  providers: [UserTypeService],
  exports: [UserTypeService],
})
export class UserTypeModule {}
