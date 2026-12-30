import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { AyahQueueConsumer } from './consumers/ayah-queue.consumer';
import { AyahQueueProducer } from './producers/ayah-queue.producer';
import { QuranModule } from '../quran/quran.module';
import { TelegramCoreModule } from '../telegram/telegram-core.module';
import { UsersModule } from '../users/users.module';
import { AYAH_QUEUE_NAME } from './queue.constants';

@Module({
  imports: [
    BullModule.registerQueue({
      name: AYAH_QUEUE_NAME,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: true,
        removeOnFail: false,
      },
    }),
    QuranModule,
    TelegramCoreModule,
    UsersModule,
  ],
  providers: [AyahQueueConsumer, AyahQueueProducer],
  exports: [AyahQueueProducer],
})
export class QueueModule {}
