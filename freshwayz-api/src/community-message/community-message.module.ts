import { Module } from '@nestjs/common';
import { CommunityMessageService } from './community-message.service';
import { CommunityMessageController } from './community-message.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CommunityMessage } from './entities/community-message.entity';
import { CommunityChatGateway } from './community-chat.gateway';
import { CommunityService } from 'src/community/community.service';
import { Community } from 'src/community/entities/community.entity';
import { AuthModule } from 'src/auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([CommunityMessage, Community]),
    AuthModule, // provides JwtAuthGuard / RolesGuard (GET /community-message is Admin-only, 17-Dec-2026)
  ],
  controllers: [CommunityMessageController],
  providers: [CommunityMessageService, CommunityChatGateway, CommunityService],
})
export class CommunityMessageModule { }
