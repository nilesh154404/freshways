import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UploadedFiles,
  UseInterceptors,
  UseGuards,
  Req,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiConsumes, ApiBody, ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { MarketingContentService } from './marketing-content.service';
import { CreateMarketingContentDto } from './dto/create-marketing-content.dto';
import { UpdateMarketingContentDto } from './dto/update-marketing-content.dto';
import { multerConfig } from './multer.config';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { RangeDTO } from 'src/helpers/pagination/dto/range.dto';

// 17-Dec-2026 (audit finding H7): customer id of the logged-in customer. Normal login tokens
// carry it in `profileId`; Google-login tokens have no profileId but `sub` is the customer id.
function tokenCustomerId(req: any): number {
  return Number(req.user?.profileId ?? req.user?.sub);
}

@ApiTags('Marketing Content')
@Controller('marketing')
export class MarketingContentController {
  constructor(private readonly marketingService: MarketingContentService) { }

  // @Post()
  // @ApiConsumes('multipart/form-data')
  // @UseInterceptors(FileFieldsInterceptor([{ name: 'media_files', maxCount: 10 }]))
  // async create(
  //   @Body() dto: CreateMarketingContentDto,
  //   @UploadedFiles() files?: { media_files?: Express.Multer.File[] },
  // ) {
  //   return this.marketingService.create(dto, files?.media_files);
  // }
  // @Post()
  // @ApiConsumes('multipart/form-data')
  // @UseInterceptors(
  //   FileFieldsInterceptor([{ name: 'media_files', maxCount: 10 }]),
  // )
  // async create(
  //   @Body() dto: CreateMarketingContentDto,
  //   @UploadedFiles()
  //   files?: { media_files?: Express.Multer.File[] },
  // ) {
  //   // return { dto, files }
  //   return this.marketingService.create(dto, files?.media_files);
  // }

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Vendor')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        categoryId: { type: 'number', example: 1 },
        productId: { type: 'number', example: 12 },
        description: { type: 'string', example: 'Fresh deals from our store' },
        vendorId: {
          type: 'number',
          example: 2,
          description: 'Required for Admin/Super Admin; auto-populated from token for Vendor',
        },
        media_files: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
        },
      },
      required: ['categoryId', 'description'],
    },
  })
  @UseInterceptors(
    FileFieldsInterceptor(
      [{ name: 'media_files', maxCount: 10 }],
      multerConfig // ✅ HERE
    )
  )
  async create(
    @Body() dto: any,
    @Req() req: any,
    @UploadedFiles() files: { media_files?: Express.Multer.File[] }
  ) {
    const data = {
      ...dto,
      categoryId: dto.categoryId ? Number(dto.categoryId) : undefined,
      productId: dto.productId ? Number(dto.productId) : undefined,
      vendorId: dto.vendorId ? Number(dto.vendorId) : undefined,
    };

    return this.marketingService.create(data, files?.media_files, req.user);
  }

  @Get()
  @ApiOperation({ summary: 'Get marketing content with optional filters and pagination' })
  async findAll(
    @Query() dto: RangeDTO,
    @Query('vendorId') vendorId?: number,
    @Query('categoryId') categoryId?: number,
    @Query('productId') productId?: number,
    @Query('customerId') customerId?: number,
  ) {
    if (vendorId || categoryId || productId) {
      return this.marketingService.filter(dto, { vendorId, categoryId, productId, customerId: customerId ? Number(customerId) : undefined });
    }
    return this.marketingService.findAll(dto, customerId ? Number(customerId) : undefined);
  }

  @Get(':id')
  async findOne(@Param('id') id: number) {
    return this.marketingService.findOne(id);
  }

  @Patch(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Vendor')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileFieldsInterceptor(
      [{ name: 'media_files', maxCount: 10 }],
      multerConfig
    )
  )
  async update(
    @Param('id') id: number,
    @Body() dto: any,
    @Req() req: any,
    @UploadedFiles() files?: { media_files?: Express.Multer.File[] },
  ) {
    const data = {
      ...dto,
      categoryId: dto.categoryId ? Number(dto.categoryId) : undefined,
      productId:
        dto.productId === '' || dto.productId === null
          ? null
          : dto.productId
            ? Number(dto.productId)
            : undefined,
      vendorId: dto.vendorId ? Number(dto.vendorId) : undefined,
    };
    return this.marketingService.update(id, data, files?.media_files, req.user);
  }

  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Vendor')
  async remove(@Param('id') id: number, @Req() req: any) {
    return this.marketingService.remove(id, req.user);
  }

  // Save/Unsave post — Customer only
  @Post(':id/save')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Customer')
  @ApiOperation({ summary: 'Save or unsave a marketing post (Customer only)' })
  @ApiResponse({ status: 403, description: 'Forbidden — Guest users cannot save posts' })
  // 17-Dec-2026 (audit finding H7): the customer is taken from the login token, not from the
  // body, so nobody can save/unsave posts as another customer. (The mobile app sends no body
  // here, so before this fix saves were stored without a user; now they get the real customer.)
  async toggleSave(
    @Param('id') id: number,
    @Body() body: { userId: number; userType?: string },
    @Req() req: any,
  ) {
    return this.marketingService.toggleSave(id, tokenCustomerId(req), 'Customer');
  }

  // Add comment — Customer only
  @Post(':id/comment')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Customer')
  @ApiOperation({ summary: 'Add a comment to a marketing post (Customer only)' })
  @ApiResponse({ status: 403, description: 'Forbidden — Guest users cannot comment' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        text: { type: 'string', example: 'Great post!' },
        userId: { type: 'number', example: 1 },
        userType: { type: 'string', example: 'Customer' },
      },
      required: ['text', 'userId'],
    },
  })
  // 17-Dec-2026 (audit finding H7): the comment author is taken from the login token, not from
  // body.userId, so nobody can comment as another customer. Body format unchanged for the app.
  async addComment(
    @Param('id') id: number,
    @Body() body: { text: string; userId: number; userType?: string },
    @Req() req: any,
  ) {
    return this.marketingService.addComment(id, body.text, tokenCustomerId(req), 'Customer');
  }

  // Delete comment — Customer only
  // 17-Dec-2026 (audit finding H7): a customer may only delete their OWN comment (others -> 403).
  @Delete('comment/:commentId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Customer')
  @ApiOperation({ summary: 'Delete a comment (Customer only)' })
  async deleteComment(@Param('commentId') commentId: number, @Req() req: any) {
    return this.marketingService.deleteComment(commentId, tokenCustomerId(req));
  }

// Share post + generate deep link
@Post(':id/share')
async sharePost(@Param('id') id: number) {
  return await this.marketingService.incrementShare(id);
}



  // Get saved posts for a user
  @Get('user/:userId/saved')
  @ApiOperation({ summary: 'Get saved posts for a user with pagination' })
  async getSavedPosts(@Param('userId') userId: number, @Query() dto: RangeDTO) {
    return this.marketingService.getSavedPosts(userId, dto);
  }

  // Get all comments by a particular customer
  @Get('user/:userId/comments')
  @ApiOperation({ summary: 'Get all comments by a particular customer with pagination' })
  async getCommentsByCustomer(@Param('userId') userId: number, @Query() dto: RangeDTO) {
    return this.marketingService.getCommentsByCustomer(userId, dto);
  }

  // ======================== REPORT ENDPOINTS ========================

  // Customer reports a post — POST /marketing/:id/report
  @Post(':id/report')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        customerId: { type: 'number', example: 5, description: 'ID of the customer reporting the post' },
        reason: { type: 'string', example: 'Inappropriate content', description: 'Reason for the report' },
      },
      required: ['customerId', 'reason'],
    },
  })
  async reportPost(
    @Param('id') id: number,
    @Body() body: { customerId: number; reason: string },
  ) {
    return this.marketingService.reportPost(Number(id), body.customerId, body.reason);
  }

  // Vendor: see all reports on their posts — GET /marketing/reports/vendor/:vendorId
  @Get('reports/vendor/:vendorId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Vendor')
  async getReportsByVendor(
    @Param('vendorId') vendorId: number,
    @Query() dto: RangeDTO,
    @Req() req: any,
  ) {
    if (req.user?.role?.toLowerCase() === 'vendor' && req.user.profileId !== Number(vendorId)) {
      throw new ForbiddenException('You cannot access reports for another vendor');
    }
    return this.marketingService.getReportsByVendor(Number(vendorId), dto);
  }

  // Admin: see all reports on all posts — GET /marketing/reports/all
  @Get('reports/all')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin')
  async getAllReports(@Query() dto: RangeDTO) {
    return this.marketingService.getAllReports(dto);
  }

  // Vendor or Admin: see all reports on a specific post — GET /marketing/:id/reports
  @Get(':id/reports')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin', 'Vendor')
  async getReportsByPost(
    @Param('id') id: number,
    @Query() dto: RangeDTO,
    @Req() req: any,
  ) {
    return this.marketingService.getReportsByPost(Number(id), req.user, dto);
  }

  // Admin: delete a reported post — DELETE /marketing/:id
  // (already exists as remove(), reused here for clarity)

  // ======================== BLOCK VENDOR ========================

  @Post('vendor/:vendorId/block')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        customerId: { type: 'number', example: 5 },
      },
      required: ['customerId'],
    },
  })
  async blockVendor(
    @Param('vendorId') vendorId: number,
    @Body() body: { customerId: number },
  ) {
    return this.marketingService.blockVendor(Number(vendorId), body.customerId);
  }
}
