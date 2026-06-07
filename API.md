# 📖 API Documentation

## Telegram Bot API

### Commands

#### `/start`
Initiates bot and shows language selection.

**Flow:**
1. User sends `/start`
2. Bot welcomes user
3. User selects language (Farsi/English)
4. Random Ayah is sent with translation

**Response:**
```
Welcome message with inline keyboard buttons
↓
Selected language confirmation
↓
Random Ayah in selected language
```

### Callback Actions

#### `lang_fa`
User selects Farsi language.

**Payload:**
```json
{
  "callback_query": {
    "id": "callback_id",
    "from": { "id": 123456, "first_name": "John" },
    "chat_instance": "1234567890",
    "data": "lang_fa"
  }
}
```

**Response:**
- Confirmation message
- Random Ayah in Farsi
- "Send Another Ayah" button

#### `lang_en`
User selects English language.

**Payload:**
```json
{
  "callback_query": {
    "data": "lang_en"
  }
}
```

**Response:**
- Confirmation message
- Random Ayah in English
- "Send Another Ayah" button

#### `send_another_ayah`
User requests another Ayah.

**Payload:**
```json
{
  "callback_query": {
    "data": "send_another_ayah"
  }
}
```

**Response:**
- New random Ayah
- Same language as before
- "Send Another Ayah" button

---

## Internal Services

### QuranService

#### `getRandomAyah(language: UserLanguage): Promise<AyahWithTranslation>`

Get a random Quran Ayah with translation.

**Parameters:**
```typescript
language: 'fa' | 'en' // Farsi or English
```

**Returns:**
```typescript
{
  ayah: {
    id: number;
    numberInSurah: number;
    surah: {
      number: number;
      name: string;
      englishName: string;
    };
    text: string;
  };
  translation?: {
    text: string;
    language: string;
  };
}
```

**Example:**
```typescript
const ayah = await quranService.getRandomAyah('fa');
// Returns: Surah Al-Fatiha, Ayah 1 (or any random Ayah)
```

#### `getAyahByReference(surahNumber: number, ayahNumber: number, language: UserLanguage): Promise<AyahWithTranslation>`

Get specific Ayah by Surah and Ayah number.

**Parameters:**
```typescript
surahNumber: 1,      // Surah Al-Fatiha
ayahNumber: 1,       // First Ayah
language: 'en'       // English translation
```

**Returns:** Same as `getRandomAyah()`

#### `getSurahs(): Promise<SurahData[]>`

Get all Quran chapters (Surahs). Cached after first call.

**Returns:**
```typescript
[
  {
    number: 1,
    name: "الفاتحة",
    englishName: "Al-Fatiha",
    numberOfAyahs: 7
  },
  // ... 113 more
]
```

#### `formatAyahMessage(ayah: AyahWithTranslation, language: UserLanguage): string`

Format Ayah for display in Telegram.

**Returns:**
```
📖 *Al-Fatiha 1*

الحمد لله رب العالمين

_Praise be to Allah, Lord of all creation._
```

---

### UserService

#### `getOrCreateUser(chatId: number): Promise<UserSession>`

Get user or create new session.

**Parameters:**
```typescript
chatId: 123456789
```

**Returns:**
```typescript
{
  chatId: 123456789,
  language: 'en',
  createdAt: Date,
  updatedAt: Date
}
```

#### `setUserLanguage(chatId: number, language: UserLanguage): Promise<UserSession>`

Update user's language preference.

**Parameters:**
```typescript
chatId: 123456789,
language: 'fa' // Farsi
```

**Returns:** Updated UserSession

#### `getUser(chatId: number): Promise<UserSession | null>`

Get user session if exists.

**Parameters:**
```typescript
chatId: 123456789
```

**Returns:** UserSession or null

#### `getAllUsers(): Promise<UserSession[]>`

Get all active users.

**Returns:** Array of UserSession objects

#### `getUsersByLanguage(language: UserLanguage): Promise<UserSession[]>`

Get users filtered by language.

**Parameters:**
```typescript
language: 'fa'
```

**Returns:** Array of Farsi-speaking users

---

### AyahQueueProducer

#### `addAyahJob(chatId: number, language: UserLanguage, type?: 'daily' | 'user_requested', delay?: number): Promise<Job>`

Add job to Ayah queue.

**Parameters:**
```typescript
chatId: 123456789,
language: 'en',
type: 'user_requested',  // Optional, default: 'user_requested'
delay: 0                 // Optional, delay in ms
```

**Returns:**
```typescript
{
  id: "user_requested-123456789-1623456789",
  data: {
    chatId: 123456789,
    language: 'en',
    type: 'user_requested',
    timestamp: 1623456789
  },
  progress: 0,
  delay: 0,
  timestamp: 1623456789,
  attempts: 0,
  failed: false,
  finishedOn: undefined,
  processedOn: undefined
}
```

#### `broadcastAyah(chatIds: number[], language: UserLanguage, delay?: number): Promise<Job[]>`

Add jobs for multiple users (broadcast).

**Parameters:**
```typescript
chatIds: [123, 456, 789],
language: 'fa',
delay: 1000  // 1 second delay between users
```

**Returns:** Array of created jobs

**Example:**
```typescript
// Send to all Farsi users with 1 second spacing
const users = await userService.getUsersByLanguage('fa');
const chatIds = users.map(u => u.chatId);
await queueProducer.broadcastAyah(chatIds, 'fa', 1000);
```

#### `getQueueStats(): Promise<QueueStats>`

Get queue statistics.

**Returns:**
```typescript
{
  queue: 'ayah-queue',
  active: 5,        // Processing now
  delayed: 10,      // Scheduled
  failed: 2,        // Failed jobs
  waiting: 15,      // Pending
  completed: 1000   // Finished
}
```

---

### TelegramService

#### `sendMessage(chatId: number, text: string, options?: SendMessageOptions): Promise<Message>`

Send message to user.

**Parameters:**
```typescript
chatId: 123456789,
text: "📖 *Al-Fatiha 1*\n\nText of Ayah",
options: {
  parse_mode: 'Markdown',
  reply_markup: {
    inline_keyboard: [/* buttons */]
  }
}
```

**Returns:** Telegram Message object

#### `sendMessageWithKeyboard(chatId: number, text: string, keyboard: any[]): Promise<Message>`

Send message with reply keyboard.

**Parameters:**
```typescript
chatId: 123456789,
text: "Select option",
keyboard: [
  ['Option 1', 'Option 2'],
  ['Option 3']
]
```

**Returns:** Telegram Message object

#### `sendMessageWithInlineButtons(chatId: number, text: string, buttons: any[]): Promise<Message>`

Send message with inline buttons (callbacks).

**Parameters:**
```typescript
chatId: 123456789,
text: "Select language",
buttons: [
  [
    { text: '🇮🇷 Farsi', callback_data: 'lang_fa' },
    { text: '🇬🇧 English', callback_data: 'lang_en' }
  ]
]
```

**Returns:** Telegram Message object

#### `editMessage(chatId: number, messageId: number, text: string, options?: SendMessageOptions): Promise<Message>`

Edit existing message.

**Parameters:**
```typescript
chatId: 123456789,
messageId: 555,
text: "Updated message",
options: { parse_mode: 'Markdown' }
```

**Returns:** Updated Telegram Message object

#### `answerCallbackQuery(queryId: string, text?: string, showAlert?: boolean): Promise<void>`

Answer callback query (button click).

**Parameters:**
```typescript
queryId: "query_123",
text: "✅ Language selected",
showAlert: false  // Show as notification (not alert)
```

**Returns:** void

---

## Queue Job Structure

### Job Payload

```typescript
interface AyahQueueJob {
  chatId: number;           // Telegram chat ID
  language: UserLanguage;   // 'fa' or 'en'
  type: 'daily' | 'user_requested';
  timestamp: number;        // Unix timestamp
}
```

### Job Options

```typescript
{
  attempts: 3,              // Retry 3 times
  backoff: {
    type: 'exponential',
    delay: 2000             // 2s base delay
  },
  removeOnComplete: true,   // Delete after success
  removeOnFail: false,      // Keep failed jobs for debugging
  priority: 5 | 10,         // 5: user, 10: daily
  jobId: "unique-id"        // Unique job identifier
}
```

### Job Lifecycle

```
1. Created
   ├─→ addAyahJob() called
   ├─→ Job ID generated
   └─→ Added to Queue

2. Pending
   ├─→ Waiting for worker
   └─→ Can be delayed

3. Processing
   ├─→ processAyahJob() running
   ├─→ Fetching Ayah
   ├─→ Sending message
   └─→ Success or Failure

4. Completed/Failed
   ├─→ Success: Removed from queue
   └─→ Failed: 
       ├─→ Attempt < 3: Retry with delay
       └─→ Attempt = 3: Move to failed queue
```

---

## Data Models

### UserSession

```typescript
interface UserSession {
  chatId: number;           // Unique Telegram ID
  language: UserLanguage;   // 'fa' or 'en'
  lastAyahId?: string;      // Last sent Ayah ID
  createdAt: Date;          // Account creation
  updatedAt: Date;          // Last activity
}
```

### QuranAyah

```typescript
interface QuranAyah {
  id: number;               // Unique ID
  numberInSurah: number;    // Position in Surah
  surah: {
    number: number;        // 1-114
    name: string;          // Arabic name
    englishName: string;   // English translation
  };
  text: string;            // Arabic text (Uthmani)
}
```

### AyahWithTranslation

```typescript
interface AyahWithTranslation {
  ayah: QuranAyah;
  translation?: {
    text: string;          // Translated text
    language: string;      // Language code
  };
}
```

---

## Error Responses

### Telegram Errors

```typescript
// Invalid token
{
  ok: false,
  error_code: 401,
  description: "Unauthorized"
}

// Rate limited
{
  ok: false,
  error_code: 429,
  description: "Too Many Requests: retry after 10"
}

// Chat not found
{
  ok: false,
  error_code: 400,
  description: "Bad Request: chat not found"
}
```

### API Errors

```typescript
// Quran API error
Error: "Failed to fetch Surahs"

// Redis connection error
Error: "Redis connection refused"

// Queue job failure
{
  failed: true,
  attempts: 3,
  error: "Telegram API error"
}
```

---

## Rate Limiting & Throttling

### Telegram Limits
- 30 messages/second per group
- Burst: max 100 messages/minute
- Solution: Stagger with delays

### Queue Settings
```typescript
// Daily broadcast for 1000 users
const delay = (1000 / 30) * 1000;  // ~33ms between jobs
await queueProducer.broadcastAyah(userIds, 'fa', delay);
```

### API Limits
- Quran.com: No practical limit
- Redis: Single instance handles 1000+ jobs

---

## Examples

### Send Ayah to User

```typescript
// In consumer
const ayah = await quranService.getRandomAyah('en');
const message = quranService.formatAyahMessage(ayah, 'en');
await telegramService.sendMessage(chatId, message, {
  parse_mode: 'Markdown',
  reply_markup: {
    inline_keyboard: [[
      { text: '📖 Send Another Ayah', callback_data: 'send_another_ayah' }
    ]]
  }
});
```

### Get User and Send Message

```typescript
const user = await userService.getUser(chatId);
if (user) {
  const ayah = await quranService.getRandomAyah(user.language);
  await telegramService.sendMessage(
    chatId,
    quranService.formatAyahMessage(ayah, user.language)
  );
}
```

### Broadcast to All Users

```typescript
const users = await userService.getAllUsers();
const farsiUsers = users.filter(u => u.language === 'fa');
const englishUsers = users.filter(u => u.language === 'en');

await queueProducer.broadcastAyah(
  farsiUsers.map(u => u.chatId),
  'fa'
);

await queueProducer.broadcastAyah(
  englishUsers.map(u => u.chatId),
  'en',
  1000  // 1 second delay
);
```

---

## Testing API Calls

### Using Telegram BotFather

```
1. Go to @BotFather
2. Select your bot
3. /setcommands
4. /start → description
5. /help → description
```

### Queue Monitoring

```bash
# Connect to Redis
redis-cli

# View queue
KEYS *ayah-queue*
HGETALL bull:ayah-queue:data

# Get job count
LLEN bull:ayah-queue:active
LLEN bull:ayah-queue:delayed
LLEN bull:ayah-queue:failed
```

---

This API documentation provides complete reference for all services and integrations.
