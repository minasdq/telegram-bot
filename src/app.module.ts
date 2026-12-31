import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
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
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        redis: {
          host: configService.get<string>('redis.host', 'localhost'),
          port: configService.get<number>('redis.port', 6379),
          username: configService.get<string>('redis.username'),
          password: configService.get<string>('redis.password'),
          db: configService.get<number>('redis.db', 0),
        },
      }),
    }),
    UsersModule,
    QuranModule,
    TelegramCoreModule,
    QueueModule,
    SchedulerModule,
    TelegramModule,
  ],
})
export class AppModule {}
