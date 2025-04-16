import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable()
export class SupabaseService {
  private supabaseClient: SupabaseClient;
  private readonly logger = new Logger(SupabaseService.name);

  constructor(private configService: ConfigService) {
    // --- Debugging Start ---
    this.logger.debug('SupabaseService constructor called.');
    if (!this.configService) {
      this.logger.error('ConfigService was NOT injected into SupabaseService!');
    } else {
      this.logger.debug('ConfigService was injected successfully.');
      // Try reading another variable from .env to see if any are loaded
      const discordToken = this.configService.get<string>('DISCORD_BOT_TOKEN');
      this.logger.debug(
        `Value of DISCORD_BOT_TOKEN in SupabaseService constructor: ${discordToken ? 'Exists' : 'MISSING'}`,
      );
      // Explicitly try reading SUPABASE_URL here for logging
      const urlForLog = this.configService.get<string>('SUPABASE_URL');
      this.logger.debug(
        `Value of SUPABASE_URL in SupabaseService constructor: ${urlForLog ? urlForLog : 'MISSING'}`,
      );
    }
    // --- Debugging End ---

    const supabaseUrl = this.configService.get<string>('SUPABASE_URL');
    const supabaseKey = this.configService.get<string>('SUPABASE_KEY');

    if (!supabaseUrl) {
      this.logger.error('SUPABASE_URL is not defined in environment variables');
      throw new Error('SUPABASE_URL is required');
    }

    if (!supabaseKey) {
      this.logger.error('SUPABASE_KEY is not defined in environment variables');
      throw new Error('SUPABASE_KEY is required');
    }

    this.logger.log(`Initializing Supabase client with URL: ${supabaseUrl}`);

    try {
      this.supabaseClient = createClient(supabaseUrl, supabaseKey);
      this.logger.log('Supabase client initialized successfully');
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Failed to initialize Supabase client: ${errorMessage}`,
      );
      throw error;
    }
  }

  get client(): SupabaseClient {
    return this.supabaseClient;
  }

  // Method to check if a wallet address is verified
  async checkWalletVerificationStatus(walletAddress: string) {
    try {
      const { data, error } = await this.supabaseClient
        .from('users')
        .select('verified, discord_id')
        .eq('wallet_address', walletAddress)
        .maybeSingle();

      if (error) {
        this.logger.error(
          `Error checking verification status: ${error.message}`,
        );
        throw error;
      }

      return {
        exists: !!data,
        verified: data?.verified || false,
        discordLinked: !!data?.discord_id,
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Exception when checking verification status: ${errorMessage}`,
      );
      throw error;
    }
  }

  // Method to set a wallet as verified and link to a Discord user
  async verifyWallet(walletAddress: string, discordUserId: string) {
    try {
      const { data, error } = await this.supabaseClient
        .from('users')
        .update({
          verified: true,
          discord_id: discordUserId,
        })
        .eq('wallet_address', walletAddress)
        .select()
        .single();

      if (error) {
        this.logger.error(`Error verifying wallet: ${error.message}`);
        throw error;
      }

      return data;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.error(`Exception when verifying wallet: ${errorMessage}`);
      throw error;
    }
  }
}
