// filepath: src/app.module.ts
import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from './config/config.module'; // Import your custom ConfigModule
import { DiscordModule } from './discord/discord.module';
import { DbModule } from './db/db.module';
import { WhitelistModule } from './modules/whitelist/whitelist.module';
import { FaqModule } from './modules/faq/faq.module';

@Module({
  imports: [
    // Core Modules
    ConfigModule, // Load configuration first and globally
    DbModule, // Setup database connection/service

    // Feature Modules
    WhitelistModule,
    FaqModule,

    // Discord Module (imports feature modules that interact with Discord)
    // Should generally be imported after feature modules it depends on,
    // or use forwardRef carefully as done in DiscordModule/WhitelistModule.
    DiscordModule,
  ],
  controllers: [AppController], // Optional: Keep for basic health check endpoint
  providers: [AppService], // Optional: Keep for basic health check endpoint
})
export class AppModule {}
