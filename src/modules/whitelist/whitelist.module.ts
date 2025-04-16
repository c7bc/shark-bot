import { Module, forwardRef } from '@nestjs/common';
import { WhitelistService } from './whitelist.service';
import { WhitelistCommands } from './whitelist.commands';
import { DbModule } from '../../db/db.module';
import { DiscordModule } from '../../discord/discord.module';
import { ConfigModule } from '@nestjs/config'; // Import ConfigModule

@Module({
  // Ensure ConfigModule is imported if not globally available,
  // as both service and commands use ConfigService
  imports: [DbModule, ConfigModule, forwardRef(() => DiscordModule)],
  providers: [WhitelistService, WhitelistCommands],
  exports: [WhitelistService],
})
export class WhitelistModule {}
