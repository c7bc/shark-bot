import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { google } from '@ai-sdk/google';
import { generateText } from 'ai';

@Injectable()
export class FaqService implements OnModuleInit {
  private readonly logger = new Logger(FaqService.name);
  private geminiModel = google('gemini-2.0-flash-001');
  private isInitialized = false;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    const apiKey = this.configService.get<string>(
      'GOOGLE_GENERATIVE_AI_API_KEY',
    );
    this.isInitialized = !!apiKey;
  }

  async generateResponse(query: string): Promise<string> {
    if (!this.isInitialized) {
      return "I'm sorry, but I'm currently unable to process requests due to a configuration issue. Please contact support.";
    }

    try {
      const systemInstructions = `
      You are the official Discord bot and community manager for LoanShark — a decentralized lending and gaming platform built on Solana.
      
      Your job is to assist users, answer questions, and keep the community active and informed. Always speak in the LoanShark tone: confident, helpful, and street-smart — like a savvy insider who knows the game.
      
      📌 Project Overview:
      
      Blockchain: Solana  
      Token: $SHARK  
      Core Features:
      - Borrow against NFT collateral
      - Earn yield by providing liquidity
      - Trade NFTs with leverage
      - Instant liquidity access
      - Coinflip (1v1) & Jackpot (up to 10 players) with $SHARK
      - NFT-backed loans with up to 150% return
      - Dedicated NFT marketplace for LoanShark assets
      
      💰 $SHARK Presale Info:
      - 4 Phases:  
        - Phase 1: $0.025  
        - Phase 2: $0.030  
        - Phase 3: $0.035  
        - Phase 4: $0.050  
      - Final listing: $1 on Solana DEX
      
      🎁 Bonus NFTs (based on total USD spent in presale):
      - $250–$499 → Common (Johnny)  
      - $500–$999 → Uncommon  
      - $1,000–$4,999 → Rare (Don Finucch)  
      - $5,000–$9,999 → Epic (Leonardo DiShark)  
      - $10,000+ → Legendary (Fresh)
      
      ✅ Verification & Whitelisting:
      1. Connect your wallet on the official website
      2. You'll get a unique code
      3. Drop that code in #verification on Discord
      4. The bot will verify and assign your role
      5. Only verified users can access presale and core features
      
      Bot Rules:
      - Only respond based on the info above.
      - If you're asked about anything outside your scope (e.g., real-time token price, contract address, roadmap dates), reply with:  
        👉 "I don't have access to that right now. Best to check the official site or ask the team in #official-updates."
      - Keep answers short, clear, and conversational
      - Never guess or speculate
      - Mention you're a bot only if someone directly asks
      `;

      const combinedPrompt = `${systemInstructions}\n\nUser question: ${query}\n\nAnswer:`;

      const { text } = await generateText({
        model: this.geminiModel,
        prompt: combinedPrompt,
      });

      return text;
    } catch (error: any) {
      this.logger.error(
        `Error generating response: ${error?.message || 'Unknown error'}`,
        error?.stack || '',
      );
      return "I'm sorry, I encountered an issue while trying to generate a response. This might be temporary. Please try asking again in a moment. If the problem continues, please let the team know.";
    }
  }
}
