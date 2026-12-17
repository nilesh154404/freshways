import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
// Patch, Param, Delete were only used by the disabled stub routes below; re-add them if re-enabling.
import { ApiBearerAuth } from '@nestjs/swagger';
import { UserService } from './user.service';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
// import { CreateUserDto } from './dto/create-user.dto'; // only used by disabled POST /user stub
// import { UpdateUserDto } from './dto/update-user.dto'; // only used by disabled PATCH /user/:id stub
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { RangeDTO } from 'src/helpers/pagination/dto/range.dto';

@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post('forgot-password')
  forgotPassword(@Body() forgotPasswordDto: ForgotPasswordDto) {
    return this.userService.forgotPassword(forgotPasswordDto);
  }

  // ---------------------------------------------------------------------------
  // DISABLED ON 17-Dec-2026 (security clean-up, audit finding L6)
  //
  // Why: POST /user was an empty NestJS-generated stub. It was public and only
  // returned the text "This action adds a new user"; it saved nothing. No admin
  // panel page, mobile app screen or other API code uses it. Admin accounts are
  // never created through the API (see the disabled register/user in auth.controller.ts).
  // Now returns 404. UserService.create() is kept in case it is needed later.
  // If re-enabled, protect it: @UseGuards(JwtAuthGuard, RolesGuard) @Roles('Super Admin')
  // ---------------------------------------------------------------------------
  // @Post()
  // create(@Body() createUserDto: CreateUserDto) {
  //   return this.userService.create(createUserDto);
  // }

  // SECURED 17-Dec-2026 (audit finding C5): was public and returned every admin/staff
  // account with email, phone and role. Now Admin / Super Admin token only
  // (no token -> 401, vendor/customer/guest -> 403). Not used by the admin panel or app.
  @Get()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin')
  findAll(@Query() dto: RangeDTO) {
    return this.userService.findAll(dto);
  }

  // SECURED 17-Dec-2026 (audit finding H5): was public, exposed business revenue/order stats.
  // Now requires a valid JWT with role Admin or Super Admin (no token -> 401, other roles -> 403).
  @Get('admin/dashboard-stats')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin')
  getAdminDashboardStats() {
    return this.userService.getAdminDashboardStats();
  }

  // ---------------------------------------------------------------------------
  // DISABLED ON 17-Dec-2026 (security clean-up, audit finding L6)
  //
  // Why: GET/PATCH/DELETE /user/:id were empty NestJS-generated stubs. They were
  // public and only returned placeholder text ("This action returns/updates/removes
  // a #id user"); they read or changed nothing. Nothing in the admin panel, mobile
  // app or API uses them. Now return 404. The UserService methods are kept.
  // If real logic is added later, protect them with Admin / Super Admin guards.
  // ---------------------------------------------------------------------------
  // @Get(':id')
  // findOne(@Param('id') id: string) {
  //   return this.userService.findOne(+id);
  // }
  //
  // @Patch(':id')
  // update(@Param('id') id: string, @Body() updateUserDto: UpdateUserDto) {
  //   return this.userService.update(+id, updateUserDto);
  // }
  //
  // @Delete(':id')
  // remove(@Param('id') id: string) {
  //   return this.userService.remove(+id);
  // }
}
