<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://coveralls.io/github/nestjs/nest?branch=master" target="_blank"><img src="https://coveralls.io/repos/github/nestjs/nest/badge.svg?branch=master#9" alt="Coverage" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

# LoanShark Discord Bot

A Discord bot built with NestJS and Necord for LoanShark project, featuring whitelist verification and AI-powered FAQ functionality.

## Features

### 1. Whitelist Verification
- Monitors a designated Discord channel for verification codes
- Validates codes against the database
- Marks users as verified in the Supabase database
- Assigns 'Whitelisted' role to verified users

### 2. AI-Powered FAQ
- Utilizes Google Gemini AI to answer project-related questions
- Responds to `/faq` commands with contextual information about the LoanShark project

## Prerequisites

- Node.js v16 or higher
- npm or yarn
- Discord Bot Token with proper permissions
- Supabase account and project
- Google Gemini API key

## Installation

1. Clone this repository
```bash
git clone https://github.com/yourusername/loanshark-bot.git
cd loanshark-bot
```

2. Install dependencies
```bash
npm install
```

3. Create a `.env` file in the root directory with the following environment variables:
```
# Discord Bot Configuration
DISCORD_BOT_TOKEN=your_bot_token_here
DISCORD_WHITELIST_CHANNEL_ID=1360475382347731044
DISCORD_WHITELISTED_ROLE_ID=your_role_id_here

# Supabase Configuration
SUPABASE_URL=your_supabase_url_here
SUPABASE_KEY=your_supabase_key_here

# Google Gemini AI Configuration
GOOGLE_GEMINI_API_KEY=your_gemini_api_key_here
```

## Database Setup

Ensure your Supabase database has the following tables:

1. `users` table with columns:
   - `id` (UUID, primary key)
   - `wallet_address` (text)
   - `verified` (boolean, default: false)

2. `whitelist_tokens` table with columns:
   - `id` (UUID, primary key)
   - `token` (text, unique)
   - `user_id` (UUID, foreign key referencing users.id)
   - `created_at` (timestamp)

## Running the Bot

### Development
```bash
npm run start:dev
```

### Production
```bash
npm run build
npm run start:prod
```

## Discord Bot Setup

1. Create a new Discord application at [Discord Developer Portal](https://discord.com/developers/applications)
2. Navigate to the "Bot" tab and click "Add Bot"
3. Enable the "Message Content Intent" under Privileged Gateway Intents
4. Copy the bot token and add it to your `.env` file
5. Use the OAuth2 URL Generator to generate an invite link with the following permissions:
   - Send Messages
   - Read Messages/View Channels
   - Manage Roles
   - Use Slash Commands
6. Invite the bot to your server using the generated URL

## Architecture

The bot is built with a modular architecture using NestJS:

- `discord/` - Discord bot setup and integration with Necord
- `modules/whitelist/` - Code for whitelist verification functionality
- `modules/faq/` - Google Gemini AI integration for FAQ handling
- `db/` - Database services for Supabase interaction
- `config/` - Configuration and environment variable setup

## License

MIT
