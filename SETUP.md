# 🚀 Setup Guide - Telegram Quran Ayah Bot

## Prerequisites

Before you start, ensure you have:
- Node.js 16+ installed
- npm or yarn package manager
- Redis server (local or remote)
- Telegram Bot Token

## Step 1: Get Telegram Bot Token

1. Open Telegram and search for `@BotFather`
2. Click `/start` and follow the menu
3. Select `/newbot`
4. Follow the prompts to create your bot
5. Copy the **Bot Token** provided

## Step 2: Install Dependencies

```bash
cd /path/to/bale-ayah-bot

# Install all dependencies
npm install
```

## Step 3: Configure Environment

### Create .env File

```bash
cp .env.example .env
```

### Edit .env

```env
# Required: Your Telegram Bot Token
TELEGRAM_BOT_TOKEN=your_actual_token_here

# Redis Configuration (local development)
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_DB=0

# Application Settings
NODE_ENV=development
LOG_LEVEL=debug

# Daily Ayah Schedule (9:00 AM Tehran time)
SEND_AYAH_HOUR=9
SEND_AYAH_MINUTE=0
```

## Step 4: Start Redis

### Option A: Using Docker (Recommended)

```bash
# Start Redis container
docker-compose up -d redis

# Verify Redis is running
docker ps | grep redis
```

### Option B: Local Redis

```bash
# macOS
brew install redis
brew services start redis

# Ubuntu/Debian
sudo apt-get install redis-server
sudo systemctl start redis-server

# Verify
redis-cli ping
# Output: PONG
```

## Step 5: Run the Bot

### Development Mode (with Hot Reload)

```bash
npm run start:dev
```

You should see:
```
✅ Application is running on port 3000
📱 Telegram Bot Token: your_token_...
⏰ Daily Ayah sending at 9:0
```

### Production Mode

```bash
npm run build
npm run start:prod
```

## Step 6: Test the Bot

1. Open Telegram
2. Search for your bot username
3. Click `/start`
4. Select your language (Farsi or English)
5. You should receive a random Ayah with translation

## Troubleshooting

### Connection Issues

**Error: `Cannot connect to Telegram`**
- Verify `TELEGRAM_BOT_TOKEN` is correct
- Check internet connection

**Error: `Redis connection refused`**
```bash
# Check if Redis is running
redis-cli ping

# If not running, start it
docker-compose up -d redis
# or
brew services start redis
```

### Queue Issues

**Error: `Queue processor failed`**
1. Check Redis is running
2. Review logs for details
3. Clear queue: `npm run queue:clear` (if command exists)

### Bot Not Responding

1. Check bot is running: Look for "Application is running"
2. Verify bot token in .env
3. Check logs for errors
4. Restart bot: `npm run start:dev`

## Useful Commands

```bash
# Format code
npm run format

# Run linter
npm run lint

# Run tests
npm run test

# Watch tests
npm run test:watch

# Generate coverage
npm run test:cov

# Build project
npm run build
```

## Project Structure

```
.
├── src/
│   ├── config/              # Configuration files
│   ├── interfaces/          # TypeScript interfaces
│   ├── modules/
│   │   ├── telegram/       # Bot handlers
│   │   ├── quran/          # Quran API & user service
│   │   ├── queue/          # Bull queue system
│   │   └── scheduler/      # Cron scheduling
│   ├── services/           # Business services
│   ├── app.module.ts       # Root module
│   └── main.ts            # Entry point
├── dist/                   # Built files (generated)
├── .env                    # Environment variables (create from .env.example)
├── package.json           # Dependencies
├── tsconfig.json          # TypeScript config
├── docker-compose.yml     # Docker services
└── README.md             # Documentation
```

## Architecture Overview

### Flow Diagram

```
User → Telegram Bot → Handler → Queue Producer → Bull Queue → 
        ↓
    Queue Consumer → Quran Service → Telegram Service → User
```

### Components

1. **Telegram Module**: Handles all user interactions
2. **Quran Module**: Manages Ayah fetching and translations
3. **Queue Module**: Processes jobs reliably using Bull
4. **Scheduler Module**: Runs daily broadcasts

## Important Notes

- The bot stores user sessions in memory (not persistent)
- For production, consider using a database
- Redis must be running for the queue to function
- Daily broadcast runs at 9:00 AM (Tehran timezone)

## Next Steps

1. Customize bot messages (edit `src/modules/telegram/constants/messages.ts`)
2. Add database persistence for user sessions
3. Deploy using Docker or a cloud platform
4. Monitor queue statistics and logs
5. Set up error alerting

## Support & Resources

- [Telegram Bot API](https://core.telegram.org/bots/api)
- [Quran.com API](https://quran.com/api)
- [NestJS Documentation](https://docs.nestjs.com)
- [Bull Queue Documentation](https://github.com/OptimalBits/bull)
- [Telegraf Documentation](https://telegraf.js.org)

---

**Need help?** Check the logs by running the bot in debug mode:
```bash
LOG_LEVEL=debug npm run start:dev
```
