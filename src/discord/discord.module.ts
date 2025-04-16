import { Module, forwardRef } from '@nestjs/common';
import { NecordModule } from 'necord';
import { ConfigModule, ConfigService } from '@nestjs/config'; // Keep imports for Necord factory
import { IntentsBitField } from 'discord.js';
import { WhitelistModule } from '../modules/whitelist/whitelist.module';
import { FaqModule } from '../modules/faq/faq.module';

@Module({
  imports: [
    // Necord setup using ConfigService for the token
    NecordModule.forRootAsync({
      imports: [ConfigModule], // Make ConfigModule available for injection into useFactory
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        token: configService.get<string>('DISCORD_BOT_TOKEN'),
        intents: [
          IntentsBitField.Flags.Guilds, // Needed for role assignment, member fetching
          IntentsBitField.Flags.GuildMembers, // Needed for fetching members, requires privileged intent enabled in Discord Dev Portal
          IntentsBitField.Flags.GuildMessages, // Needed for reading messages
          IntentsBitField.Flags.MessageContent, // Needed for reading message content, requires privileged intent
          IntentsBitField.Flags.DirectMessages, // If you plan to interact via DMs
        ],
        // development: process.env.NODE_ENV !== 'production' ? [configService.get<string>('YOUR_DEV_GUILD_ID')] : false, // Optional: Register commands only in dev guild
      }),
    }),
    // Import feature modules that contain Necord listeners or commands
    // Use forwardRef if there's a circular dependency (e.g., WhitelistModule needs DiscordModule/Client)
    forwardRef(() => WhitelistModule),
    FaqModule,
  ],
  // No need to export NecordModule usually
})
export class DiscordModule {}
