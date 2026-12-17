import { Controller, Get, Post, Body, Patch, Param, Delete, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { CommunityMessageService } from './community-message.service';
import { CreateCommunityMessageDto } from './dto/create-community-message.dto';
import { UpdateCommunityMessageDto } from './dto/update-community-message.dto';
import { ApiTags } from '@nestjs/swagger';
import { JoinCommunityDto } from 'src/community/dto/join-community.dto';
import { CommunityService } from 'src/community/community.service';
import { RangeDTO } from 'src/helpers/pagination/dto/range.dto';


@ApiTags('CommunityChats')
@Controller('community-message')
export class CommunityMessageController {
  constructor(private readonly communityMessageService: CommunityMessageService,
    private readonly communityService: CommunityService) { }

  @Post(":communityId/join")
  async join(
    @Param("communityId") communityId: number,
    @Body() body: JoinCommunityDto
  ) {
    return this.communityService.joinCommunity(
      communityId,
      body.customerId
    );
  }

  // GET /community-chat/1/chats → get history
  @Get(":communityId/chats")
  async getChats(@Param("communityId") communityId: number, @Query() dto: RangeDTO) {
    return await this.communityMessageService.getMessages(communityId, dto);
  }

  // POST /community-chat/1/chat → send message
  @Post(":communityId/chat")
  async send(
    @Param("communityId") communityId: number,
    @Body() body: CreateCommunityMessageDto
  ) {
    return await this.communityMessageService.sendMessage(
      body.customerId,
      communityId,
      body.message
    );
  }

  @Post()
  create(@Body() createCommunityMessageDto: CreateCommunityMessageDto) {
    return this.communityMessageService.create(createCommunityMessageDto);
  }

  // SECURED 17-Dec-2026 (audit finding C5): was public and returned EVERY chat message of
  // EVERY community, with the sender's full customer record (phone, email, address).
  // Now Admin / Super Admin only (no token -> 401, others -> 403).
  // The mobile app does not use this route (it uses /:communityId/chats, /join and /chat,
  // which are unchanged).
  @Get()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin', 'Super Admin')
  async findAll(@Query() dto: RangeDTO) {
    return await this.communityMessageService.findAll(dto);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.communityMessageService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateCommunityMessageDto: UpdateCommunityMessageDto) {
    return this.communityMessageService.update(+id, updateCommunityMessageDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.communityMessageService.remove(+id);
  }
}
