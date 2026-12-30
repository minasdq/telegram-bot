import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  const configService = app.get(ConfigService);
  const logger = new Logger('Bootstrap');
  const port = process.env.PORT || 3000;
  const hour = configService.get<number>('scheduler.sendAyahHour', 9);
  const minute = configService.get<number>('scheduler.sendAyahMinute', 0);
  const token = configService.get<string>('telegramBotToken', '');

  logger.log('Telegram Ayah Bot is starting...');

  await app.listen(port);
  logger.log(`Application is running on port ${port}`);
  if (configService.get<string>('nodeEnv') !== 'production') {
    logger.log(`Telegram Bot Token: ${token.substring(0, 10)}...`);
  }
  logger.log(`Daily Ayah sending at ${hour}:${String(minute).padStart(2, '0')} (Asia/Tehran)`);
  const adminChatId = configService.get<string>('adminChatId');
  if (!adminChatId) {
    logger.warn('ADMIN_CHAT_ID is not set; new-user notifications are disabled');
  }
}

bootstrap();
