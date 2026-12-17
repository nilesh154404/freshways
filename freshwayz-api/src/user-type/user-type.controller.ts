import { Controller, Get, Query, UseGuards } from '@nestjs/common';
// Post, Body, Patch, Param, Delete were only used by the disabled stub routes below; re-add them if re-enabling.
import { ApiBearerAuth } from '@nestjs/swagger';
import { UserTypeService } from './user-type.service';
// import { CreateUserTypeDto } from './dto/create-user-type.dto'; // only used by disabled POST /user-type stub
// import { UpdateUserTypeDto } from './dto/update-user-type.dto'; // only used by disabled PATCH /user-type/:id stub
import { RangeDTO } from 'src/helpers/pagination/dto/range.dto';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';

@Controller('user-type')
export class UserTypeController {
  constructor(private readonly userTypeService: UserTypeService) {}

  // ---------------------------------------------------------------------------
  // DISABLED ON 17-Dec-2026 (security clean-up, audit findings H5 / L6)
  //
  // Why: POST /user-type was an empty NestJS-generated stub. It was public, its
  // request DTO is empty and it only returned "This action adds a new userType";
  // it created nothing. Roles (user types) are fixed data (Admin, Vendor, Customer…)
  // and must never be created or changed from outside. Nothing in the admin panel,
  // mobile app or API uses it. Now returns 404. UserTypeService.create() is kept.
  // If real logic is ever added: Super Admin only, and never allow creating
  // or renaming admin-level roles through the API.
  // ---------------------------------------------------------------------------
  // @Post()
  // create(@Body() createUserTypeDto: CreateUserTypeDto) {
  //   return this.userTypeService.create(createUserTypeDto);
  // }

  // SECURED 17-Dec-2026 (audit finding H5): was public and listed every role with its id
  // (e.g. Admin = 7), which helps attackers target admin creation. Now Admin / Super Admin
  // token only (no token -> 401, vendor/customer/guest -> 403). Not used by the admin panel or app.
  @Get()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin')
  findAll(@Query() dto: RangeDTO) {
    return this.userTypeService.findAll(dto);
  }

  // ---------------------------------------------------------------------------
  // DISABLED ON 17-Dec-2026 (security clean-up, audit findings H5 / L6)
  //
  // Why: GET/PATCH/DELETE /user-type/:id were empty NestJS-generated stubs. They were
  // public and only returned placeholder text ("This action returns/updates/removes
  // a #id userType"); they read or changed nothing. A role must never be modified or
  // deleted from outside (it would change what every account of that role can do).
  // Nothing in the admin panel, mobile app or API uses them. Now return 404.
  // The UserTypeService methods are kept. If real logic is ever added: Super Admin only.
  // ---------------------------------------------------------------------------
  // @Get(':id')
  // findOne(@Param('id') id: string) {
  //   return this.userTypeService.findOne(+id);
  // }
  //
  // @Patch(':id')
  // update(@Param('id') id: string, @Body() updateUserTypeDto: UpdateUserTypeDto) {
  //   return this.userTypeService.update(+id, updateUserTypeDto);
  // }
  //
  // @Delete(':id')
  // remove(@Param('id') id: string) {
  //   return this.userTypeService.remove(+id);
  // }
}
