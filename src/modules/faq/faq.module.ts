// filepath: src/modules/faq/faq.module.ts
import { Module } from '@nestjs/common';
import { FaqService } from './faq.service';
import { FaqCommands } from './faq.commands';
// ConfigModule is global

@Module({
  providers: [FaqService, FaqCommands], // Provide the service and command handler
  exports: [FaqService], // Export service if needed elsewhere
})
export class FaqModule {}
