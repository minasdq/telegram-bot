# 📚 Architecture Documentation

## System Design

### Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     Telegram Bot Users                      │
└────────────────────────┬────────────────────────────────────┘
                         │ /start, callback queries, text
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                   Telegram Module                           │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ TelegramListener                                    │   │
│  │ - handleStart()     → Language selection           │   │
│  │ - handleText()      → User commands                │   │
│  │ - handleCallback()  → Button clicks                │   │
│  └────────────────┬────────────────────────────────────┘   │
│                   │                                         │
│  ┌────────────────▼────────────────────────────────────┐   │
│  │ TelegramService                                     │   │
│  │ - sendMessage()  → Send to Telegram API             │   │
│  │ - editMessage()                                     │   │
│  │ - answerCallback()                                  │   │
│  └─────────────────────────────────────────────────────┘   │
└──────────────────┬────────────────────────────────────┬────┘
                   │                                    │
          ┌────────▼─────────┐                  ┌──────▼──────────┐
          │  UserService     │                  │  QueueProducer  │
          │ - getUser()      │                  │ - addAyahJob()  │
          │ - setLanguage()  │                  │ - broadcast()   │
          │ - getAllUsers()  │                  │ - getStats()    │
          └──────────────────┘                  └──────┬──────────┘
                                                       │
                                    ┌──────────────────▼────────────┐
                                    │   Bull Queue (Redis)         │
                                    │ - ayah-queue                 │
                                    │ - job retry & backoff        │
                                    └──────────────────┬────────────┘
                                                       │
                                    ┌──────────────────▼────────────┐
                                    │ AyahQueueConsumer            │
                                    │ @Process('send-ayah')        │
                                    │ - fetch Ayah                 │
                                    │ - format message             │
                                    │ - send to Telegram           │
                                    └──────────────────┬────────────┘
                                                       │
                                    ┌──────────────────▼────────────┐
                                    │  QuranService                │
                                    │ - getRandomAyah()            │
                                    │ - getAyahByRef()             │
                                    │ - formatMessage()            │
                                    │ - Quran.com API              │
                                    └──────────────────────────────┘

Scheduler (Daily 9:00 AM)
        │
        ├─ getSurahs() ─cache
        ├─ getAllUsers()
        └─ broadcastAyah() → Queue → Consumer → Telegram
```

## Module Dependencies

### Dependency Graph

```
AppModule
├── ConfigModule (Global)
├── ScheduleModule
├── BullModule (Redis)
├── TelegramModule
│   ├── TelegramService
│   ├── TelegramListener
│   ├── UserService
│   └── QuranModule (imported)
├── QuranModule
│   ├── QuranService
│   └── UserService
├── QueueModule
│   ├── AyahQueueProducer
│   ├── AyahQueueConsumer
│   ├── QuranModule (imported)
│   └── TelegramModule (imported)
└── SchedulerModule
    ├── SchedulerService
    ├── QuranModule (imported)
    └── QueueModule (imported)
```

## Data Flow

### 1. User Starts Bot

```
User: /start
  │
  ├─→ TelegramListener.handleStart()
  │     ├─→ UserService.getOrCreateUser()
  │     └─→ TelegramService.sendMessage() [Welcome message]
  │
  └─→ Display language buttons
```

### 2. User Selects Language

```
User: clicks "Farsi" button
  │
  ├─→ TelegramListener.handleCallbackQuery()
  │     ├─→ UserService.setUserLanguage()
  │     ├─→ TelegramService.answerCallbackQuery()
  │     └─→ AyahQueueProducer.addAyahJob()
  │           └─→ Queue.add('send-ayah', { chatId, language, type: 'user_requested' })
  │
  └─→ Job added to Bull Queue
       │
       ├─→ AyahQueueConsumer.processAyahJob()
       │     ├─→ QuranService.getRandomAyah()
       │     │     ├─→ QuranService.getSurahs() [cached]
       │     │     ├─→ Random Surah selection
       │     │     ├─→ Quran.com API call
       │     │     └─→ Return Ayah with translation
       │     │
       │     ├─→ QuranService.formatAyahMessage()
       │     │     └─→ Format: Surah name + Ayah text + Translation
       │     │
       │     └─→ TelegramService.sendMessage()
       │           └─→ Send formatted Ayah + buttons
       │
       └─→ Message sent to user
```

### 3. Daily Broadcast (9:00 AM)

```
Cron: Every day at 9:00 AM
  │
  ├─→ SchedulerService.handleDailyAyahBroadcast()
  │     ├─→ UserService.getAllUsers()
  │     ├─→ Group by language (Farsi/English)
  │     │
  │     ├─→ For each language group:
  │     │     └─→ AyahQueueProducer.broadcastAyah()
  │     │           ├─→ Create job for each user
  │     │           │     └─→ Queue.add('send-ayah', { ..., type: 'daily' })
  │     │           │
  │     │           └─→ Each job processes independently
  │     │
  │     └─→ Users receive Ayah simultaneously
  │
  └─→ Process repeats next day
```

## Error Handling Strategy

### Queue Job Failures

```
┌─ Job Execution
│
├─ Success: Job.complete() → Remove from queue
│
├─ Failure (attempt 1-2):
│   └─ Exponential backoff (2s, 4s, 8s)
│       └─ Retry next attempt
│
└─ Failure (attempt 3):
    ├─ Store in failed queue
    └─ Log error for monitoring
```

### Service Error Handling

```
Try-Catch in all services:
├─ Quran API errors → Log + throw
├─ Telegram API errors → Log + throw  
├─ Redis errors → Log + throw
└─ User action errors → Display user-friendly message
```

## Performance Considerations

### Caching

**Surahs Cache**
- Stored in memory
- Populated on first request
- Reduces API calls (114 Surahs)
- ~2KB memory footprint

### Queue Processing

**Job Distribution**
- Farsi users: priority 10
- English users: priority 5
- Daily jobs: 1000ms delay between groups
- Prevents rate limiting

**Retry Strategy**
```
Attempt 1: Immediate
Attempt 2: 2 seconds (2^1 * 1000)
Attempt 3: 4 seconds (2^2 * 1000)
```

### API Rate Limiting

- Quran.com: No rate limit (public API)
- Telegram: 30 messages/second per group
- Redis: No practical limit for this use case

## Scaling Considerations

### Current Limitations

1. **Memory**: User sessions stored in-memory
   - Max ~1000 users before issues

2. **Redis Single Instance**: 
   - Works for ~10K concurrent jobs

3. **Telegram**: 
   - 30 msg/sec per group
   - Need stagger for 1000+ users

### Scaling Strategy

1. **Database Integration**
   ```typescript
   // Replace UserService with DB queries
   async getOrCreateUser(chatId: number): Promise<UserSession> {
     return db.users.findOrCreate({ chatId });
   }
   ```

2. **Distributed Workers**
   ```
   - Multiple queue consumers
   - Load balanced across servers
   - Shared Redis instance
   ```

3. **Batch Broadcasting**
   ```typescript
   // Stagger messages for large groups
   const delay = index * Math.ceil(1000 / usersPerSecond);
   queue.add(job, { delay });
   ```

## Monitoring & Observability

### Metrics to Track

```typescript
interface QueueMetrics {
  activeJobs: number;
  delayedJobs: number;
  failedJobs: number;
  completedJobs: number;
  processingTime: number; // ms
}
```

### Log Levels

```
DEBUG: Detailed operations (Queue stats every 5 min)
INFO: Important events (User joined, Ayah sent)
WARN: Potential issues (API delays)
ERROR: Failures (Queue job failed after 3 attempts)
```

## Security Considerations

1. **Token Management**
   - Never log bot token
   - Use environment variables
   - Rotate periodically

2. **User Data**
   - Don't store sensitive data
   - Use in-memory storage (not persistent)
   - Clear sessions on restart

3. **Input Validation**
   - Validate Telegram commands
   - Sanitize user inputs
   - Rate limiting per user

## Testing Strategy

### Unit Tests
```typescript
// QuranService.getRandomAyah()
// UserService.setUserLanguage()
// TelegramListener.handleCallback()
```

### Integration Tests
```typescript
// Queue job processing
// Telegram message delivery
// User session management
```

### E2E Tests
```typescript
// Full user journey: start → language → receive Ayah
// Daily broadcast
```

## Deployment Checklist

- [ ] Environment variables configured
- [ ] Redis instance running
- [ ] Docker image built
- [ ] Health checks passing
- [ ] Logs configured
- [ ] Error monitoring setup
- [ ] Backup strategy defined
- [ ] Rollback plan ready

---

This architecture ensures:
✅ Reliability through queuing
✅ Scalability with distributed workers
✅ Maintainability with clean separation
✅ Performance with caching
✅ Observability with logging
