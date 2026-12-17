import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FileUploadService } from './file-upload.service';
import { FileUploadController } from './file-upload.controller';
import { FileUpload } from './entities/file-upload.entity';
import { MarketingContent } from 'src/marketing-content/entities/marketing-content.entity';
import { AuthModule } from 'src/auth/auth.module';

@Module({
  // AuthModule provides JwtAuthGuard / RolesGuard (vendor/tenant file lists, 17-Dec-2026)
  imports: [TypeOrmModule.forFeature([FileUpload, MarketingContent]), AuthModule],
  controllers: [FileUploadController],
  providers: [FileUploadService],
  exports: [FileUploadService], // ✅ export so other modules can use it
})
export class FileUploadModule {}
