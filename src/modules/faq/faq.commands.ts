import { Injectable, Logger } from '@nestjs/common';
import {
  SlashCommand,
  Context,
  Options,
  SlashCommandContext,
  StringOption,
} from 'necord';
import { FaqService } from './faq.service';
import { ConfigService } from '@nestjs/config'; // Ensure ConfigService is imported

// Define the structure for the options using Necord's specific decorators
class FaqCommandDto {
  // Use StringOption decorator directly here
  @StringOption({
    name: 'query',
    description: 'Your question about the LoanShark project',
    required: true,
    // 'type' is inferred by StringOption
  })
  query: string;
}

// Define command metadata outside the class
const FAQ_COMMAND_META = {
  name: 'faq',
  description: 'Ask a question about the LoanShark project',
};

@Injectable()
export class FaqCommands {
  private readonly logger = new Logger(FaqCommands.name);
  private readonly allowedChannelId: string | undefined; // Allow undefined
  private readonly devGuildId: string | undefined; // Store guild ID
  private readonly commandGuilds: string[] | undefined; // Property to store guilds for the decorator

  constructor(
    private readonly faqService: FaqService,
    private readonly configService: ConfigService,
  ) {
    // Get the FAQ Channel ID from config
    this.allowedChannelId = this.configService.get<string>(
      'DISCORD_FAQ_CHANNEL_ID',
    );
    // Get the Dev Guild ID from config
    this.devGuildId = this.configService.get<string>('DISCORD_DEV_GUILD_ID');

    // Determine the guilds array based on devGuildId
    this.commandGuilds = this.devGuildId ? [this.devGuildId] : undefined; // Assign guilds here

    // Log channel restriction status
    if (!this.allowedChannelId) {
      this.logger.error(
        'DISCORD_FAQ_CHANNEL_ID is not configured! FAQ command channel check will fail.',
      );
    } else {
      this.logger.log(
        `FAQ command restricted to channel ID: ${this.allowedChannelId}`,
      );
    }

    // Log guild registration status
    if (this.commandGuilds) {
      // Check the derived property
      this.logger.log(
        `Registering FAQ command for Guild ID(s): ${this.commandGuilds.join(', ')}`,
      );
    } else {
      this.logger.warn(
        `DISCORD_DEV_GUILD_ID not set. FAQ command will be registered globally.`,
      );
    }
  }

  // Use the static metadata definition instead of this.faqCommandMeta
  @SlashCommand(FAQ_COMMAND_META)
  async onFaqCommand(
    @Context() [interaction]: SlashCommandContext, // Use SlashCommandContext provided by Necord
    // Apply the @Options decorator to the method parameter, typed with the DTO
    @Options() { query }: FaqCommandDto,
  ) {
    // Ensure interaction is ChatInputCommandInteraction (good practice)
    if (!interaction.isChatInputCommand()) return;

    // Add a check here to ensure the allowed channel ID is configured
    if (!this.allowedChannelId) {
      this.logger.error(
        'FAQ command invoked, but DISCORD_FAQ_CHANNEL_ID is not configured.',
      );
      return interaction.reply({
        content:
          'Sorry, the FAQ command is not configured correctly on this server. Please contact an administrator.',
        ephemeral: true,
      });
    }

    // 1. Check if the command was used in the allowed channel
    if (interaction.channelId !== this.allowedChannelId) {
      this.logger.warn(
        `FAQ command used by ${interaction.user.tag} in wrong channel: ${interaction.channelId}`,
      );
      return interaction.reply({
        content: `This command can only be used in the <#${this.allowedChannelId}> channel.`, // Link to the channel
        ephemeral: true, // Make the reply visible only to the user
      });
    }

    this.logger.log(
      `Processing /faq command from ${interaction.user.tag}. Query: "${query}"`,
    );

    try {
      // 2. Defer the reply as AI generation can take time
      await interaction.deferReply(); // Use ephemeral: true if you want the AI response to be private

      // 3. Generate the response using the FaqService
      const response = await this.faqService.generateResponse(query);

      // 4. Send the AI's response as a follow-up
      return interaction.followUp({
        content: response,
        // ephemeral: true // Make response private if deferReply was ephemeral
      });
    } catch (error: any) {
      this.logger.error(
        `Error processing /faq command for ${interaction.user.tag}: ${error?.message || 'Unknown error'}`,
        error?.stack || '',
      );
      // Try to send an error message back to the user
      const errorMessage =
        'Sorry, I encountered an error while processing your question. Please try again later.';
      if (interaction.deferred || interaction.replied) {
        return interaction.followUp({ content: errorMessage, ephemeral: true });
      } else {
        return interaction.reply({ content: errorMessage, ephemeral: true });
      }
    }
  }
}
