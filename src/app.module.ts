import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { BullModule } from '@nestjs/bull';
import config from './config/configuration';
import { UsersModule } from './users/users.module';
import { TelegramCoreModule } from './telegram/telegram-core.module';
import { TelegramModule } from './telegram/telegram.module';
import { QuranModule } from './quran/quran.module';
import { QueueModule } from './queue/queue.module';
import { SchedulerModule } from './scheduler/scheduler.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [config],
      envFilePath: '.env',
    }),
    ScheduleModule.forRoot(),
    BullModule.forRoot({
      redis: {
        host: process.env.REDIS_HOST || 'localhost',
        port: Number(process.env.REDIS_PORT || 6379),
        username: process.env.REDIS_USERNAME,
        password: process.env.REDIS_PASSWORD,
        db: Number(process.env.REDIS_DB || 0),
      },
    }),
    UsersModule,
    QuranModule,
    TelegramCoreModule,
    QueueModule,
    TelegramModule,
    SchedulerModule,
  ],
})
export class AppModule {}
