import { Injectable, Logger } from '@nestjs/common';
import { SlashCommand, Button, Modal, Context } from 'necord';
import { WhitelistService } from './whitelist.service';
import {
  PermissionFlagsBits,
  EmbedBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  InteractionType,
  GuildMember,
  ChatInputCommandInteraction,
  ButtonInteraction,
  ModalSubmitInteraction,
  CacheType,
  Colors,
  AttachmentBuilder,
  MessageFlags, // Import MessageFlags
} from 'discord.js';
import { ConfigService } from '@nestjs/config';
import * as path from 'path';
import * as fs from 'fs';

// --- Constants for Custom IDs ---
const SETUP_WHITELIST_COMMAND = 'setup-whitelist';
const SHOW_VERIFY_MODAL_BUTTON_ID = 'show_verify_modal_button';
const VERIFY_WALLET_MODAL_ID = 'verify_wallet_modal';
const WALLET_INPUT_ID = 'wallet_input';
// --------------------------------

// Define command metadata for the setup command
const SETUP_COMMAND_META = {
  name: SETUP_WHITELIST_COMMAND,
  description: 'Posts the whitelist verification message with a button.',
  defaultMemberPermissions: PermissionFlagsBits.ManageGuild, // Only admins can set this up
};

@Injectable()
export class WhitelistCommands {
  private readonly logger = new Logger(WhitelistCommands.name);
  private readonly devGuildId: string | undefined;
  private readonly commandGuilds: string[] | undefined;
  private readonly bannerPath: string;
  private readonly confirmedBannerPath: string;
  private readonly iconPath: string;

  constructor(
    private readonly whitelistService: WhitelistService,
    private readonly configService: ConfigService,
  ) {
    this.devGuildId = this.configService.get<string>('DISCORD_DEV_GUILD_ID');
    this.commandGuilds = this.devGuildId ? [this.devGuildId] : undefined;
    const imageDir = path.join(process.cwd(), 'src', 'images');
    this.bannerPath = path.join(imageDir, 'banner_embed.png');
    this.confirmedBannerPath = path.join(imageDir, 'banner_confirmed.png');
    this.iconPath = path.join(imageDir, 'icon.png');

    // Optional: Check if files exist on startup
    if (!fs.existsSync(this.bannerPath)) {
      this.logger.warn(`Banner image not found at: ${this.bannerPath}`);
    }
    if (!fs.existsSync(this.confirmedBannerPath)) {
      this.logger.warn(
        `Confirmed banner image not found at: ${this.confirmedBannerPath}`,
      );
    }
    if (!fs.existsSync(this.iconPath)) {
      this.logger.warn(`Icon image not found at: ${this.iconPath}`);
    }
  }

  /**
   * Command for administrators to post the initial whitelist message.
   */
  @SlashCommand(SETUP_COMMAND_META)
  async onSetupWhitelistCommand(
    @Context() [interaction]: [ChatInputCommandInteraction<CacheType>],
  ) {
    // Check permissions FIRST, before deferring
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      const noPermsEmbed = new EmbedBuilder()
        .setColor(Colors.Red)
        .setTitle('❌ Permission Denied')
        .setDescription('You do not have permission to use this command.')
        .setTimestamp();
      // Use reply here as we haven't deferred yet
      return interaction.reply({
        embeds: [noPermsEmbed],
        flags: MessageFlags.Ephemeral, // Use flags
      });
    }

    // Defer the reply ephemerally BEFORE long operations
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    // Check if channel is available before proceeding
    if (!interaction.channel) {
      this.logger.error(
        `Interaction channel not found for setup command in guild ${interaction.guildId}.`,
      );
      const noChannelEmbed = new EmbedBuilder()
        .setColor(Colors.Red)
        .setTitle('❌ Error')
        .setDescription(
          'Could not find the channel to post the message in. Please try again.',
        )
        .setTimestamp();
      // Use followUp because we deferred
      return interaction.followUp({
        embeds: [noChannelEmbed],
        flags: MessageFlags.Ephemeral, // Use flags
      });
    }

    // Ensure channel is a text-based channel within the guild
    if (!interaction.channel.isTextBased()) {
      this.logger.error(
        `Interaction channel is not a valid text-based guild channel. Type: ${String(interaction.channel)}`,
      );
      const wrongChannelEmbed = new EmbedBuilder()
        .setColor(Colors.Red)
        .setTitle('❌ Error')
        .setDescription('Cannot post the message in this type of channel.')
        .setTimestamp();
      // Use followUp because we deferred
      return interaction.followUp({
        embeds: [wrongChannelEmbed],
        flags: MessageFlags.Ephemeral, // Use flags
      });
    }

    const filesToSend = [];
    const embed = new EmbedBuilder()
      .setColor(Colors.Blue)
      .setTitle('✨ LoanShark Whitelist Verification ✨')
      .setDescription(
        '## Welcome to LoanShark! \n\n' +
          'Verify your wallet address below to link your Discord account and receive the **Whitelisted** role. ' +
          'This role unlocks full access on our website for upcoming token sales and exclusive features.\n\n' +
          '### 📝 Verification Process:\n' +
          '> 1️⃣ Click the **Verify Wallet** button below\n' +
          '> 2️⃣ Enter your **Solana wallet address**\n' +
          '> 3️⃣ Submit the form\n\n' +
          '⚠️ **Important:** Make sure you have already registered on the LoanShark website with the wallet you intend to verify.',
      )
      .setTimestamp();

    // Add banner if exists
    if (fs.existsSync(this.bannerPath)) {
      embed.setImage('attachment://banner_embed.png');
      filesToSend.push(
        new AttachmentBuilder(this.bannerPath, { name: 'banner_embed.png' }),
      );
    } else {
      this.logger.warn(
        `Setup banner not found: ${this.bannerPath}. Skipping image.`,
      );
    }

    // Add footer with icon if exists
    const iconAttachmentName = 'icon.png';
    if (fs.existsSync(this.iconPath)) {
      embed.setFooter({
        text: 'LoanShark Finance | Secure & Transparent',
        iconURL: `attachment://${iconAttachmentName}`,
      });
      // Avoid adding the icon twice if it's already added for the banner
      if (!filesToSend.some((f) => f.name === iconAttachmentName)) {
        filesToSend.push(
          new AttachmentBuilder(this.iconPath, { name: iconAttachmentName }),
        );
      }
    } else {
      this.logger.warn(
        `Footer icon not found: ${this.iconPath}. Skipping icon.`,
      );
      embed.setFooter({ text: 'LoanShark Finance | Secure & Transparent' });
    }

    // Create the verification button with a checkmark emoji
    const verifyButton = new ButtonBuilder()
      .setCustomId(SHOW_VERIFY_MODAL_BUTTON_ID)
      .setLabel('Verify Wallet')
      .setStyle(ButtonStyle.Primary)
      .setEmoji('✅');

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      verifyButton,
    );

    try {
      // Send the message with the embed, button, and attachments TO THE CHANNEL
      // This does NOT use the interaction response methods
      await interaction.channel.send({
        embeds: [embed],
        components: [row],
        files: filesToSend,
      });

      // Confirm to the admin that the message was posted using followUp
      const successEmbed = new EmbedBuilder()
        .setColor(Colors.Green)
        .setTitle('✅ Setup Successful')
        .setDescription(
          'The whitelist verification message has been posted successfully in this channel!',
        )
        .setTimestamp();

      // Use followUp because we deferred
      return interaction.followUp({
        embeds: [successEmbed],
        flags: MessageFlags.Ephemeral, // Use flags
      });
    } catch (error) {
      this.logger.error(
        `Failed to send whitelist message or follow up: ${error}`,
      );
      try {
        const errorEmbed = new EmbedBuilder()
          .setColor(Colors.Red)
          .setTitle('❌ Setup Failed')
          .setDescription('Failed to post the whitelist message.')
          .addFields({
            name: 'Troubleshooting',
            value:
              'Please check that the bot has proper permissions to send messages, embeds, and attach files in this channel.',
          })
          .setTimestamp();

        // Use followUp here as well, as the initial deferral happened
        // Check if already followed up to avoid errors
        if (!interaction.ephemeral) {
          // Check if the deferred reply was ephemeral
          await interaction.followUp({
            embeds: [errorEmbed],
            flags: MessageFlags.Ephemeral, // Use flags
          });
        } else {
          // If already followed up (e.g., with success message before error), edit the reply
          await interaction.editReply({
            embeds: [errorEmbed],
            // Files/components might need to be cleared or adjusted if editing
            components: [],
            files: [],
          });
        }
      } catch (replyError) {
        this.logger.error(
          `Failed to send error followUp/editReply for whitelist message failure: ${replyError}`,
        );
      }
    }
  }

  /**
   * Handles the button click to show the verification modal.
   * Showing a modal inherently acknowledges the interaction.
   */
  @Button(SHOW_VERIFY_MODAL_BUTTON_ID)
  async onVerifyButton(
    @Context() [interaction]: [ButtonInteraction<CacheType>],
  ) {
    try {
      // Create the modal for wallet verification
      const modal = new ModalBuilder()
        .setCustomId(VERIFY_WALLET_MODAL_ID)
        .setTitle('LoanShark Wallet Verification');

      // Create the wallet address input field
      const walletInput = new TextInputBuilder()
        .setCustomId(WALLET_INPUT_ID)
        .setLabel('Your Solana Wallet Address')
        .setStyle(TextInputStyle.Short)
        .setPlaceholder('Enter your SOL wallet address (e.g., SoL4n4...w4LLet)')
        .setRequired(true)
        .setMinLength(32) // Basic length check for Solana addresses
        .setMaxLength(44); // Basic length check for Solana addresses

      // Add the input field to an action row
      const actionRow = new ActionRowBuilder<TextInputBuilder>().addComponents(
        walletInput,
      );

      // Add the action row to the modal
      modal.addComponents(actionRow);

      // Show the modal to the user - this acknowledges the button interaction
      await interaction.showModal(modal);
    } catch (error) {
      this.logger.error(`Error showing modal: ${error}`);
      // Attempt to send an ephemeral follow-up if showing modal fails
      // It might fail if the interaction already timed out before showModal errored
      try {
        const errorEmbed = new EmbedBuilder()
          .setColor(Colors.Red)
          .setTitle('❌ Error')
          .setDescription(
            'Could not open the verification form. Please try again.',
          )
          .setTimestamp();

        // Use reply here, as showModal failing means the interaction wasn't acknowledged by it
        // Check if replied/deferred just in case something else happened
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({
            embeds: [errorEmbed],
            flags: MessageFlags.Ephemeral, // Use flags
          });
        } else {
          // If somehow already replied/deferred, try followUp
          await interaction.followUp({
            embeds: [errorEmbed],
            flags: MessageFlags.Ephemeral, // Use flags
          });
        }
      } catch (replyError) {
        this.logger.error(
          `Failed to send error reply/followUp for modal show failure: ${replyError}`,
        );
      }
    }
  }

  /**
   * Handles the submission of the verification modal.
   */
  @Modal(VERIFY_WALLET_MODAL_ID)
  async onVerifyModalSubmit(
    @Context() [interaction]: [ModalSubmitInteraction<CacheType>],
  ) {
    // Safe check for modal submit interaction type
    if (!interaction || interaction.type !== InteractionType.ModalSubmit)
      return;

    const iconAttachmentName = 'icon.png';
    const replyFiles = [];
    if (fs.existsSync(this.iconPath)) {
      replyFiles.push(
        new AttachmentBuilder(this.iconPath, { name: iconAttachmentName }),
      );
    }

    // Defer reply ephemerally - REQUIRED for modal submissions before processing
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    try {
      // Extract the wallet address from the modal submission
      const wallet = interaction.fields.getTextInputValue(WALLET_INPUT_ID);

      // Validate the wallet format (this now uses the improved validation)
      if (!this.whitelistService.isValidSolanaAddress(wallet)) {
        const invalidWalletEmbed = new EmbedBuilder()
          .setColor(Colors.Red)
          .setTitle('❌ Invalid Wallet')
          .setDescription('The wallet address you entered is not valid.')
          .addFields(
            { name: 'Error', value: 'Invalid Solana wallet address format.' },
            {
              name: 'Solution',
              value: 'Please check your wallet address and try again.',
            },
          )
          .setTimestamp();

        if (fs.existsSync(this.iconPath)) {
          invalidWalletEmbed.setFooter({
            text: 'LoanShark Finance | Secure & Transparent',
            iconURL: `attachment://${iconAttachmentName}`,
          });
        } else {
          invalidWalletEmbed.setFooter({
            text: 'LoanShark Finance | Secure & Transparent',
          });
        }

        // Use followUp because we deferred
        return interaction.followUp({
          embeds: [invalidWalletEmbed],
          files: replyFiles, // Attach icon file
          flags: MessageFlags.Ephemeral, // Use flags
        });
      }

      // Verify the wallet using the whitelist service
      const result = await this.whitelistService.verifyWallet(
        wallet,
        interaction.user.id,
        interaction.user.username,
        interaction.member as GuildMember | null, // Pass member for role assignment
      );

      if (result.success) {
        // --- Channel Success Embed ---
        const successEmbed = new EmbedBuilder()
          .setColor(Colors.Green)
          .setTitle('✅ Verification Successful')
          .setDescription(
            `Your wallet \`${wallet}\` has been verified successfully!`,
          )
          .addFields({
            name: 'Next Steps',
            value:
              'You have been granted the **Whitelisted** role. You can now refresh the website to proceed with your purchase.',
          })
          .setTimestamp();

        if (fs.existsSync(this.iconPath)) {
          successEmbed.setFooter({
            text: 'LoanShark Finance | Secure & Transparent',
            iconURL: `attachment://${iconAttachmentName}`,
          });
        } else {
          successEmbed.setFooter({
            text: 'LoanShark Finance | Secure & Transparent',
          });
        }

        // Send ephemeral confirmation in the channel using followUp
        await interaction.followUp({
          embeds: [successEmbed],
          files: replyFiles, // Attach icon file
          flags: MessageFlags.Ephemeral, // Use flags
        });

        // --- DM Embed ---
        const dmFiles = [];
        const confirmedBannerName = 'banner_confirmed.png';
        const dmEmbed = new EmbedBuilder()
          .setColor(Colors.Gold)
          .setTitle('🎉 LoanShark Whitelist Verification Successful')
          .setDescription(
            'Your wallet has been successfully verified for the LoanShark whitelist!',
          )
          .addFields(
            { name: 'Wallet Address', value: `\`${wallet}\``, inline: true },
            { name: 'Status', value: '✅ Verified', inline: true },
            { name: 'Role Assigned', value: '**Whitelisted**', inline: true },
            {
              name: 'Next Steps',
              value:
                'You now have access to presale features on the LoanShark website. Simply refresh the page to continue with your purchase.',
            },
            {
              name: 'Need Help?',
              value:
                'Contact our support team in the LoanShark Discord server.',
            },
          )
          .setTimestamp();

        // Add confirmed banner if exists
        if (fs.existsSync(this.confirmedBannerPath)) {
          dmEmbed.setImage(`attachment://${confirmedBannerName}`);
          dmFiles.push(
            new AttachmentBuilder(this.confirmedBannerPath, {
              name: confirmedBannerName,
            }),
          );
        } else {
          this.logger.warn(
            `Confirmed banner not found: ${this.confirmedBannerPath}. Skipping image in DM.`,
          );
        }

        // Add footer with icon if exists
        if (fs.existsSync(this.iconPath)) {
          dmEmbed.setFooter({
            text: 'LoanShark Finance | Secure & Transparent',
            iconURL: `attachment://${iconAttachmentName}`,
          });
          // Avoid adding the icon twice if it's already added for the banner
          if (!dmFiles.some((f) => f.name === iconAttachmentName)) {
            dmFiles.push(
              new AttachmentBuilder(this.iconPath, {
                name: iconAttachmentName,
              }),
            );
          }
        } else {
          this.logger.warn(
            `Footer icon not found: ${this.iconPath}. Skipping icon in DM.`,
          );
          dmEmbed.setFooter({
            text: 'LoanShark Finance | Secure & Transparent',
          });
        }

        // Send DM confirmation with more details
        try {
          await interaction.user.send({
            embeds: [dmEmbed],
            files: dmFiles, // Attach confirmed banner and icon
          });
        } catch (dmError: any) {
          this.logger.warn(
            `Could not send DM to ${interaction.user.tag} (ID: ${interaction.user.id}): ${dmError?.message || 'Unknown DM error'}`,
          );
          // No need to inform the user about DM failure, they already got the channel confirmation
        }

        return; // Success path ends here
      } else {
        // --- Verification Failed Embed ---
        const errorEmbed = new EmbedBuilder()
          .setColor(Colors.Red)
          .setTitle('❌ Verification Failed')
          .setDescription('We could not verify your wallet address.')
          .addFields(
            { name: 'Error', value: result.error || 'Unknown error' },
            {
              name: 'Need Help?',
              value:
                'Contact our support team in the LoanShark Discord server if you believe this is an error.',
            },
          )
          .setTimestamp();

        if (fs.existsSync(this.iconPath)) {
          errorEmbed.setFooter({
            text: 'LoanShark Finance | Secure & Transparent',
            iconURL: `attachment://${iconAttachmentName}`,
          });
        } else {
          errorEmbed.setFooter({
            text: 'LoanShark Finance | Secure & Transparent',
          });
        }

        // Use followUp because we deferred
        return interaction.followUp({
          embeds: [errorEmbed],
          files: replyFiles, // Attach icon file
          flags: MessageFlags.Ephemeral, // Use flags
        });
      }
    } catch (error: any) {
      this.logger.error(
        `Error processing modal submission from ${interaction.user.tag}: ${error?.message || 'Unknown error'}`,
        error?.stack || '',
      );

      // --- System Error Embed ---
      const systemErrorEmbed = new EmbedBuilder()
        .setColor(Colors.Red)
        .setTitle('⚠️ System Error')
        .setDescription('An error occurred while processing your request.')
        .addFields(
          {
            name: 'What happened?',
            value:
              'Our system encountered an issue while trying to verify your wallet.',
          },
          {
            name: 'What to do?',
            value:
              'Please try again later or contact support if the issue persists.',
          },
        )
        .setTimestamp();

      if (fs.existsSync(this.iconPath)) {
        systemErrorEmbed.setFooter({
          text: 'LoanShark Finance | Secure & Transparent',
          iconURL: `attachment://${iconAttachmentName}`,
        });
      } else {
        systemErrorEmbed.setFooter({
          text: 'LoanShark Finance | Secure & Transparent',
        });
      }

      // Handle response - use followUp as we definitely deferred
      try {
        // Check if already followed up to avoid errors (though unlikely in this catch block)
        if (!interaction.replied) {
          // Check if the deferred reply has been used
          await interaction.followUp({
            embeds: [systemErrorEmbed],
            files: replyFiles, // Attach icon file
            flags: MessageFlags.Ephemeral, // Use flags
          });
        } else {
          // If somehow already followed up, edit the reply
          await interaction.editReply({
            embeds: [systemErrorEmbed],
            components: [],
            files: replyFiles, // Attach icon file
          });
        }
      } catch (replyError) {
        this.logger.error(
          `Failed to send error followUp/editReply for modal submission error: ${replyError}`,
        );
      }
    }
  }
}
