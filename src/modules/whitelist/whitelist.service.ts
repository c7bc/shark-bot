import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client, GuildMember } from 'discord.js';
import { SupabaseService } from '../../db/supabase.service';
import { PublicKey } from '@solana/web3.js'; // Add this import

@Injectable()
export class WhitelistService {
  private readonly logger = new Logger(WhitelistService.name);
  private readonly whitelistRoleId: string;

  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly configService: ConfigService,
    private readonly client: Client,
  ) {
    this.whitelistRoleId = this.configService.get<string>(
      'DISCORD_WHITELISTED_ROLE_ID',
    );

    this.logger.log(`Whitelist role ID: ${this.whitelistRoleId}`);
    if (!this.whitelistRoleId) {
      this.logger.error(
        'DISCORD_WHITELISTED_ROLE_ID is not configured in the environment variables!',
      );
    }
  }

  // Replace the simple regex validation with the robust PublicKey validation
  isValidSolanaAddress(address: string): boolean {
    try {
      const publicKey = new PublicKey(address);
      return PublicKey.isOnCurve(publicKey.toBuffer());
    } catch (error) {
      this.logger.warn(`Error during Solana address validation: ${error}`);
      return false;
    }
  }

  async verifyWallet(
    walletAddress: string,
    discordUserId: string,
    discordUsername: string,
    member: GuildMember | null,
  ): Promise<{ success: boolean; error?: string }> {
    try {
      this.logger.log(
        `Verifying wallet: ${walletAddress} for Discord user: ${discordUsername} (${discordUserId})`,
      );

      // 1. Check if wallet exists and is verified in 'users' table
      const { data: existingUser, error: existingUserError } =
        await this.supabaseService.client
          .from('users')
          .select('id, verified, discord_id')
          .eq('wallet_address', walletAddress)
          .maybeSingle();

      if (existingUserError) {
        throw new Error(`DB Error (Check User): ${existingUserError.message}`);
      }

      if (!existingUser) {
        return {
          success: false,
          error:
            'Wallet not found. Please ensure you have registered on the LoanShark website with this wallet first.',
        };
      }

      // 2. Check if this wallet is already verified
      if (existingUser.verified) {
        // If already verified, ensure the current Discord ID matches the one in the DB
        // And attempt to assign role if they don't have it (e.g., if they left/rejoined server)
        if (existingUser.discord_id === discordUserId) {
          this.logger.log(
            `Wallet ${walletAddress} already verified by user ${discordUsername}. Attempting role assignment check.`,
          );
          await this.assignWhitelistRole(discordUserId, member);
          return {
            success: false,
            error: 'This wallet is already verified by you.',
          };
        } else if (existingUser.discord_id) {
          // Wallet verified, but by a DIFFERENT discord user
          return {
            success: false,
            error:
              'This wallet has already been verified by another Discord account.',
          };
        } else {
          // Wallet verified, but no discord_id linked (e.g., verified via website only before)
          // Allow this user to link it now. Proceed to step 3 check.
          this.logger.log(
            `Wallet ${walletAddress} verified, but not linked to a Discord ID. Proceeding with linking check.`,
          );
        }
      }

      // 3. Check if this Discord user has already verified *another* wallet
      const { data: existingVerification, error: verificationError } =
        await this.supabaseService.client
          .from('discord_verifications')
          .select('wallet_address')
          .eq('discord_user_id', discordUserId)
          .maybeSingle();

      if (verificationError) {
        throw new Error(
          `DB Error (Check Verification): ${verificationError.message}`,
        );
      }

      if (existingVerification) {
        // If the existing verification is for the *same* wallet, it's redundant but okay (handled in step 2).
        // If it's for a *different* wallet, block it.
        if (existingVerification.wallet_address !== walletAddress) {
          return {
            success: false,
            error: `You have already verified a different wallet (${existingVerification.wallet_address}). Each Discord account can only verify one wallet.`,
          };
        }
        // If same wallet, log and proceed (role assignment will happen)
        this.logger.log(
          `User ${discordUsername} is re-verifying the same wallet ${walletAddress}. Proceeding.`,
        );
      }

      // 4. Update user as verified and link Discord ID
      const { error: updateError } = await this.supabaseService.client
        .from('users')
        .update({
          verified: true,
          discord_id: discordUserId,
        })
        .eq('id', existingUser.id);

      if (updateError) {
        throw new Error(`DB Error (Update User): ${updateError.message}`);
      }

      // 5. Record/Upsert the verification in the tracking table
      // Use upsert to handle cases where the user might re-trigger verification for the same wallet
      const { error: recordError } = await this.supabaseService.client
        .from('discord_verifications')
        .upsert(
          {
            discord_user_id: discordUserId,
            discord_username: discordUsername,
            wallet_address: walletAddress,
            verified_at: new Date().toISOString(),
          },
          { onConflict: 'discord_user_id' },
        );

      if (recordError) {
        // Log error but don't block success, as main verification succeeded
        this.logger.error(
          `DB Error (Record Verification): Failed to record/upsert verification: ${recordError.message}`,
        );
      }

      // 6. Assign Discord role
      const roleAssigned = await this.assignWhitelistRole(
        discordUserId,
        member,
      );
      if (!roleAssigned) {
        // Log that role assignment failed, but verification is still successful
        this.logger.warn(
          `Verification successful for ${discordUsername}, but failed to assign Discord role automatically.`,
        );
      }

      this.logger.log(
        `Successfully verified wallet ${walletAddress} for user ${discordUsername}`,
      );
      return { success: true };
    } catch (error: any) {
      this.logger.error(
        `Error verifying wallet ${walletAddress} for ${discordUsername}: ${error?.message || 'Unknown error'}`,
        error?.stack || '',
      );
      return {
        success: false,
        error:
          'An internal error occurred during verification. Please try again later or contact support.',
      };
    }
  }

  /**
   * Assigns the whitelist role to the user.
   * Tries the specific member object first if provided, then falls back to searching guilds.
   */
  private async assignWhitelistRole(
    discordUserId: string,
    member: GuildMember | null,
  ): Promise<boolean> {
    if (!this.whitelistRoleId) {
      this.logger.error(
        'Cannot assign role: Whitelist Role ID is not configured.',
      );
      return false;
    }

    // 1. Try assigning role via the provided member object (most efficient)
    if (member) {
      try {
        // Check if member already has the role
        if (member.roles.cache.has(this.whitelistRoleId)) {
          this.logger.log(
            `User ${member.user.tag} already has the whitelist role in guild ${member.guild.name}.`,
          );
          return true;
        }

        const role = await member.guild.roles.fetch(this.whitelistRoleId);
        if (!role) {
          this.logger.warn(
            `Whitelist role ID ${this.whitelistRoleId} not found in guild ${member.guild.name}.`,
          );
        } else {
          await member.roles.add(role);
          this.logger.log(
            `Assigned whitelist role to ${member.user.tag} in guild ${member.guild.name}.`,
          );
          return true; // Role assigned successfully
        }
      } catch (error: any) {
        this.logger.error(
          `Error assigning role to member ${member.user.tag} in guild ${member.guild.name}: ${error?.message || 'Unknown error'}`,
        );
        // Don't return false yet, fallback to searching other guilds
      }
    } else {
      this.logger.warn(
        `No member object provided for user ${discordUserId}. Falling back to guild search.`,
      );
    }

    // 2. Fallback: Iterate through all guilds the bot is in (less efficient)
    this.logger.log(
      `Attempting role assignment by searching guilds for user ${discordUserId}...`,
    );
    try {
      for (const guild of this.client.guilds.cache.values()) {
        try {
          const fetchedMember = await guild.members
            .fetch(discordUserId)
            .catch(() => null); // Fetch member, return null if not found
          if (!fetchedMember) continue; // User not in this guild

          // Check if member already has the role
          if (fetchedMember.roles.cache.has(this.whitelistRoleId)) {
            this.logger.log(
              `User ${fetchedMember.user.tag} already has the whitelist role in guild ${guild.name}.`,
            );
            return true; // Found user with role in another guild
          }

          const role = await guild.roles
            .fetch(this.whitelistRoleId)
            .catch(() => null);
          if (!role) {
            this.logger.warn(
              `Whitelist role ID ${this.whitelistRoleId} not found in guild ${guild.name}.`,
            );
            continue; // Role doesn't exist in this guild
          }

          await fetchedMember.roles.add(role);
          this.logger.log(
            `Assigned whitelist role to user ${fetchedMember.user.tag} in guild ${guild.name} via guild search.`,
          );
          return true; // Role assigned successfully
        } catch (guildError: any) {
          // Log errors like missing permissions for a specific guild
          if (guildError.code === 50013) {
            // Missing Permissions
            this.logger.warn(
              `Missing permissions to assign roles in guild ${guild.name} (ID: ${guild.id}).`,
            );
          } else if (guildError.code === 10007) {
            // Unknown Member
            // This case is handled by the .catch(() => null) above, but log just in case
            this.logger.warn(
              `User ${discordUserId} not found in guild ${guild.name} during role assignment search.`,
            );
          } else {
            this.logger.error(
              `Failed to assign role in guild ${guild.name}: ${guildError?.message || 'Unknown error'}`,
              guildError?.stack || '',
            );
          }
        }
      }

      // If loop completes without assigning role
      this.logger.warn(
        `Could not find user ${discordUserId} in any mutual guilds with the required role, or failed to assign the role.`,
      );
      return false;
    } catch (error: any) {
      this.logger.error(
        `General error during assignWhitelistRole guild search: ${error?.message || 'Unknown error'}`,
        error?.stack || '',
      );
      return false;
    }
  }
}
