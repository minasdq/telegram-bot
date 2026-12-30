export default () => ({
  nodeEnv: process.env.NODE_ENV || 'development',
  logLevel: process.env.LOG_LEVEL || 'debug',
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN,
  adminChatId: process.env.ADMIN_CHAT_ID,
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    db: parseInt(process.env.REDIS_DB || '0', 10),
    username: process.env.REDIS_USERNAME,
    password: process.env.REDIS_PASSWORD,
  },
  scheduler: {
    sendAyahHour: parseInt(process.env.SEND_AYAH_HOUR || '9'),
    sendAyahMinute: parseInt(process.env.SEND_AYAH_MINUTE || '0'),
  },
  quranApi: {
    baseUrl: 'https://api.quran.com/api/v4',
  },
});
