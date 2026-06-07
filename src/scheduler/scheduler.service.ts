import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import { ConfigService } from '@nestjs/config';
import { UserService } from '../users/user.service';
import { AyahQueueProducer } from '../queue/producers/ayah-queue.producer';
import { UserLanguage } from '../users/user.interface';

@Injectable()
export class SchedulerService implements OnModuleInit {
  private readonly logger = new Logger(SchedulerService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly schedulerRegistry: SchedulerRegistry,
    private readonly userService: UserService,
    private readonly ayahQueueProducer: AyahQueueProducer,
  ) {}

  onModuleInit() {
    const hour = this.configService.get<number>('scheduler.sendAyahHour', 9);
    const minute = this.configService.get<number>('scheduler.sendAyahMinute', 0);

    const job = new CronJob(
      `${minute} ${hour} * * *`,
      () => void this.handleDailyAyahBroadcast(),
      null,
      true,
      'Asia/Tehran',
    );

    this.schedulerRegistry.addCronJob('daily-ayah-broadcast', job);

    const statsJob = new CronJob('*/5 * * * *', () => void this.handleQueueStats());
    this.schedulerRegistry.addCronJob('queue-stats', statsJob);

    this.logger.log(
      `Daily Ayah broadcast scheduled at ${hour}:${String(minute).padStart(2, '0')} (Asia/Tehran)`,
    );
  }

  async handleDailyAyahBroadcast() {
    try {
      this.logger.log('Starting daily Ayah broadcast...');

      const allUsers = await this.userService.getAllUsers();

      if (allUsers.length === 0) {
        this.logger.log('No active users for daily broadcast');
        return;
      }

      this.logger.log(`Broadcasting to ${allUsers.length} users`);

      const farsiUsers = allUsers.filter((u) => u.language === UserLanguage.FARSI);
      const englishUsers = allUsers.filter((u) => u.language === UserLanguage.ENGLISH);

      if (farsiUsers.length > 0) {
        await this.ayahQueueProducer.broadcastAyah(
          farsiUsers.map((u) => u.chatId),
          UserLanguage.FARSI,
          0,
        );
        this.logger.log(`Daily Ayah broadcast to ${farsiUsers.length} Farsi users`);
      }

      if (englishUsers.length > 0) {
        await this.ayahQueueProducer.broadcastAyah(
          englishUsers.map((u) => u.chatId),
          UserLanguage.ENGLISH,
          1000,
        );
        this.logger.log(`Daily Ayah broadcast to ${englishUsers.length} English users`);
      }

      this.logger.log('Daily Ayah broadcast completed');
    } catch (error) {
      this.logger.error('Error in daily Ayah broadcast', error);
    }
  }

  getNextBroadcastTime(): Date {
    const hour = this.configService.get<number>('scheduler.sendAyahHour', 9);
    const minute = this.configService.get<number>('scheduler.sendAyahMinute', 0);
    const now = new Date();
    const next = new Date(now);
    next.setHours(hour, minute, 0, 0);

    if (next <= now) {
      next.setDate(next.getDate() + 1);
    }

    return next;
  }

  async handleQueueStats() {
    try {
      const stats = await this.ayahQueueProducer.getQueueStats();
      this.logger.debug(`Queue Stats: ${JSON.stringify(stats)}`);
    } catch (error) {
      this.logger.error('Error getting queue stats', error);
    }
  }
}
