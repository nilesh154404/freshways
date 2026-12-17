// src/file-upload/file-upload.controller.ts
import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UploadedFile,
  UseInterceptors,
  UseGuards,
  Req,
  ForbiddenException,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { FileUploadService } from './file-upload.service';
import { UploadFileDto } from './dto/upload-file.dto';
import { multerConfig } from './multer.config';
import { FileUpload } from './entities/file-upload.entity';
import { CreateFileUploadDto } from './dto/create-file-upload.dto';

@ApiTags('File Upload')
@Controller('files')
export class FileUploadController {
  constructor(private readonly fileService: FileUploadService) { }

  @Post('upload')
  @ApiOperation({ summary: 'Upload file' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
        customerId: { type: 'number', example: 1 },
        vendorId: { type: 'number', example: 2 },
        orderId: { type: 'number', example: 2 },
        tenantId: { type: 'number', example: 2 },
        marketingContentId: { type: 'number', },
      },
    },
  })
  @ApiResponse({ status: 201, type: FileUpload })
  @UseInterceptors(FileInterceptor('file', multerConfig))
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: UploadFileDto,
  ): Promise<FileUpload> {
    return this.fileService.saveFile(
      file,
      body.customerId,
      body.vendorId,
      body.orderId, body.marketingContentId,body.tenantId
    );
  }

  @Get('customer/:customerId')
  @ApiOperation({ summary: 'Get all file URLs by Customer ID' })
  @ApiParam({ name: 'customerId', type: Number, example: 1 })
  @ApiResponse({
    status: 200,
    description: 'Array of file URLs',
    type: [String],
  })
  async getFilesByCustomer(
    @Param('customerId', ParseIntPipe) customerId: number,
  ): Promise<string[]> {
    return this.fileService.getFilesByCustomer(customerId);
  }

  // SECURED 17-Dec-2026 (audit finding C5): was public. Now Admin (any vendor) or the vendor
  // themself (own vendorId only; other ids -> 403). No token -> 401, customer/guest -> 403.
  @Get('vendor/:vendorId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Vendor')
  @ApiOperation({ summary: 'Get all file URLs by Vendor ID' })
  @ApiParam({ name: 'vendorId', type: Number, example: 5 })
  @ApiResponse({
    status: 200,
    description: 'Array of file URLs',
    type: [String],
  })
  async getFilesByVendor(
    @Param('vendorId', ParseIntPipe) vendorId: number,
    @Req() req: any,
  ): Promise<string[]> {
    if (req.user?.role?.toLowerCase() === 'vendor' && Number(req.user?.profileId) !== vendorId) {
      throw new ForbiddenException('You can only view files for your own vendor account');
    }
    return this.fileService.getFilesByVendor(vendorId);
  }


  // SECURED 17-Dec-2026 (audit finding C5): was public. Tenant file lists are an admin view:
  // Admin / Super Admin only. No token -> 401, others -> 403.
  @Get('msfc/:tenantId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin')
  @ApiOperation({ summary: 'Get all file URLs by Vendor ID' })
  @ApiParam({ name: 'tenantId', type: Number, example: 5 })
  @ApiResponse({
    status: 200,
    description: 'Array of file URLs',
    type: [String],
  })
  async getFilesByTen(
    @Param('tenantId', ParseIntPipe) tenantId: number,
  ): Promise<string[]> {
    return this.fileService.getFilesByTen(tenantId);
  }

  @Get('order/:orderId')
  @ApiOperation({ summary: 'Get all file URLs by Vendor ID' })
  @ApiParam({ name: 'orderId', type: Number, example: 5 })
  @ApiResponse({
    status: 200,
    description: 'Array of file URLs',
    type: [String],
  })
  async getFilesByOrder(
    @Param('orderId', ParseIntPipe) orderId: number,
  ): Promise<string[]> {
    return this.fileService.getFilesByOrder(orderId);
  }

  // @Post()
  // create(@Body() createFileUploadDto: CreateFileUploadDto) {
  //   return this.fileService.create(createFileUploadDto);
  // }

  // @Get()
  // findAll() {
  //   return this.fileUploadService.findAll();
  // }

  // @Get(':id')
  // findOne(@Param('id') id: string) {
  //   return this.fileUploadService.findOne(+id);
  // }

  // @Patch(':id')
  // update(@Param('id') id: string, @Body() updateFileUploadDto: UpdateFileUploadDto) {
  //   return this.fileUploadService.update(+id, updateFileUploadDto);
  // }

  // @Delete(':id')
  // remove(@Param('id') id: string) {
  //   return this.fileUploadService.remove(+id);
  // }
}
