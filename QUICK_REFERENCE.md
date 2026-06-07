# 📋 Quick Reference Guide

## Project Quick Links

| Document | Purpose | Use When |
|----------|---------|----------|
| [README.md](README.md) | Overview & features | Getting started |
| [SETUP.md](SETUP.md) | Installation guide | First-time setup |
| [ARCHITECTURE.md](ARCHITECTURE.md) | System design | Understanding structure |
| [API.md](API.md) | Complete API reference | Using services |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Production deployment | Going live |
| [TESTING.md](TESTING.md) | Testing guide | Writing tests |

## Quick Start (2 minutes)

```bash
# 1. Install dependencies
npm install

# 2. Create .env file
cp .env.example .env
# Edit: Add your TELEGRAM_BOT_TOKEN

# 3. Start Redis
docker-compose up -d redis

# 4. Run bot
npm run start:dev

# 5. Test
# Send /start to your bot on Telegram
```

## Common Commands

```bash
npm run start:dev      # Development mode (hot reload)
npm run build          # Build project
npm run start:prod     # Production mode
npm run lint           # Check code quality
npm run format         # Format code
npm test              # Run tests
npm run test:watch    # Watch mode
npm run test:cov      # Coverage report
```

## Directory Tree

```
bale-ayah-bot/
├── src/
│   ├── config/
│   │   └── configuration.ts
│   ├── interfaces/
│   │   ├── user.interface.ts
│   │   ├── quran.interface.ts
│   │   └── queue.interface.ts
│   ├── modules/
│   │   ├── telegram/
│   │   │   ├── telegram.service.ts
│   │   │   ├── telegram.listener.ts
│   │   │   ├── telegram.module.ts
│   │   │   └── constants/
│   │   │       └── messages.ts
│   │   ├── quran/
│   │   │   └── quran.module.ts
│   │   ├── queue/
│   │   │   ├── consumers/
│   │   │   │   └── ayah-queue.consumer.ts
│   │   │   ├── producers/
│   │   │   │   └── ayah-queue.producer.ts
│   │   │   └── queue.module.ts
│   │   └── scheduler/
│   │       ├── scheduler.service.ts
│   │       └── scheduler.module.ts
│   ├── services/
│   │   ├── quran.service.ts
│   │   └── user.service.ts
│   ├── app.module.ts
│   └── main.ts
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── .env.example
├── .eslintrc.json
├── .prettierrc
├── .gitignore
├── Dockerfile
├── docker-compose.yml
├── nginx.conf
├── package.json
├── tsconfig.json
├── README.md
├── SETUP.md
├── ARCHITECTURE.md
├── API.md
├── DEPLOYMENT.md
└── TESTING.md
```

## Environment Variables

```env
# Required
TELEGRAM_BOT_TOKEN=your_token

# Redis (defaults to localhost)
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_DB=0

# Optional
NODE_ENV=development
LOG_LEVEL=debug
SEND_AYAH_HOUR=9
SEND_AYAH_MINUTE=0
```

## Architecture in 30 Seconds

```
User → Telegram Bot → Command Handler → Queue Job
                                          ↓
                                      Worker Process
                                          ↓
                                    Fetch Ayah + Translation
                                          ↓
                                       Send to User
```

## Key Files to Know

| File | Responsibility |
|------|-----------------|
| `main.ts` | Bootstrap application |
| `app.module.ts` | Module orchestration |
| `telegram.service.ts` | Telegram API |
| `quran.service.ts` | Quran data |
| `ayah-queue.consumer.ts` | Job processing |
| `scheduler.service.ts` | Daily tasks |

## File Locations

```
Main entry:        src/main.ts
Root module:       src/app.module.ts
Telegram logic:    src/modules/telegram/
Quran logic:       src/modules/quran/
Queue logic:       src/modules/queue/
Scheduler:         src/modules/scheduler/
Services:          src/services/
Interfaces:        src/interfaces/
Configuration:     src/config/
Tests:             tests/
Environment:       .env (create from .env.example)
Dependencies:      package.json
```

## Debugging Tips

### Bot not responding?
```bash
# 1. Check bot running
ps aux | grep node

# 2. Check logs
tail -f logs/app.log

# 3. Verify token
curl -X GET https://api.telegram.org/botYOUR_TOKEN/getMe

# 4. Restart
npm run start:dev
```

### Queue not processing?
```bash
# 1. Check Redis
redis-cli ping
# Output: PONG

# 2. Check queue
redis-cli LLEN bull:ayah-queue:active

# 3. View Redis monitor
redis-cli monitor
```

### API errors?
```bash
# Check Quran API
curl https://api.quran.com/api/v4/chapters

# View application logs
LOG_LEVEL=debug npm run start:dev
```

## Common Errors & Solutions

| Error | Solution |
|-------|----------|
| `Cannot connect to Telegram` | Check `TELEGRAM_BOT_TOKEN` |
| `Redis connection refused` | Start Redis: `docker-compose up redis` |
| `Timeout` | Increase timeout, check internet |
| `Module not found` | Run `npm install` |
| `Permission denied` | Check file permissions |

## Development Workflow

```
1. Make code changes
2. npm run format     # Format code
3. npm run lint      # Check syntax
4. npm test          # Run tests
5. npm run start:dev # Test locally
6. git push          # Commit changes
7. CI/CD pipeline    # Automated tests
8. Deploy            # Production
```

## Performance Tips

1. **Caching**: Surah data cached in memory
2. **Queue**: Exponential backoff on retries
3. **Rate Limiting**: 1-second delays between batch sends
4. **Compression**: Enable gzip in production (nginx)
5. **Connection Pool**: Keep-alive for HTTP

## Security Checklist

- [ ] Never commit `.env`
- [ ] Use environment variables for secrets
- [ ] Validate user input
- [ ] Use HTTPS in production
- [ ] Enable Redis password
- [ ] Use secrets manager (AWS, Azure, etc.)
- [ ] Regular backups
- [ ] Monitor access logs

## Monitoring Essentials

```bash
# Queue status
redis-cli LLEN bull:ayah-queue:active
redis-cli LLEN bull:ayah-queue:failed

# Memory usage
docker stats bale-ayah-bot

# Logs
docker logs bale-ayah-bot -f --tail 100

# Health check
curl http://localhost:3000/health
```

## Database Schema (Future)

When adding persistence:

```sql
CREATE TABLE users (
  chat_id BIGINT PRIMARY KEY,
  language VARCHAR(10),
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);

CREATE TABLE ayahs (
  id INT PRIMARY KEY,
  surah_number INT,
  ayah_number INT,
  text TEXT,
  farsi_translation TEXT,
  english_translation TEXT
);

CREATE TABLE user_preferences (
  chat_id BIGINT,
  key VARCHAR(50),
  value VARCHAR(255)
);
```

## Scaling Strategy

```
Small (< 100 users)
├── Single instance
├── In-memory storage
└── Local Redis

Medium (100-1000 users)
├── Single instance + load balancing
├── Database for persistence
├── Redis persistence

Large (1000+ users)
├── Multiple instances
├── Shared database
├── Redis cluster
├── Message queue scaling
```

## Cost Breakdown

| Component | Cost | Alternative |
|-----------|------|-------------|
| Compute | $5/mo | Free tier |
| Redis | Free | $15/mo managed |
| Domain | $12/year | None |
| **Total** | **~$7/mo** | **Free** |

## Resources & Links

- 🔗 [NestJS Docs](https://docs.nestjs.com)
- 🔗 [Telegram Bot API](https://core.telegram.org/bots/api)
- 🔗 [Quran.com API](https://quran.com/api)
- 🔗 [Bull Queue Docs](https://github.com/OptimalBits/bull)
- 🔗 [Telegraf Docs](https://telegraf.js.org)
- 🔗 [Docker Docs](https://docs.docker.com)

## Get Help

1. **Documentation**: Read the relevant `.md` file
2. **Logs**: Enable debug logging: `LOG_LEVEL=debug`
3. **Community**: NestJS Discord, Telegram groups
4. **Issues**: Create GitHub issue with error logs

## Next Steps

1. ✅ Installation & setup
2. ✅ Basic usage
3. 🔄 Customize messages
4. 🔄 Add database persistence
5. 🔄 Deploy to production
6. 🔄 Monitor & optimize

## Version Info

- **NestJS**: 10.3.0
- **Node.js**: 16+
- **TypeScript**: 5.3.3
- **Redis**: 7
- **Telegraf**: 4.16.2

---

**Quick Reference Version**: 1.0
**Last Updated**: 2024
**Project**: Telegram Quran Ayah Bot
