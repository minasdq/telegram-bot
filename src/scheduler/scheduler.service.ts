import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import { ConfigService } from '@nestjs/config';
import { UserService } from '../users/user.service';
import { AyahQueueProducer } from '../queue/producers/ayah-queue.producer';

const TEHRAN_TZ = 'Asia/Tehran';
const EARLY_FIRE_GRACE_MS = 2 * 60 * 1000;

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
      `0 ${minute} ${hour} * * *`,
      () => void this.handleDailyAyahBroadcast(),
      null,
      true,
      TEHRAN_TZ,
    );

    this.schedulerRegistry.addCronJob('daily-ayah-broadcast', job);

    const statsJob = new CronJob('*/5 * * * *', () => void this.handleQueueStats());
    this.schedulerRegistry.addCronJob('queue-stats', statsJob);

    this.logger.log(
      `Daily Ayah broadcast scheduled at ${hour}:${String(minute).padStart(2, '0')} (${TEHRAN_TZ})`,
    );
    this.logger.log(`Next daily Ayah broadcast: ${job.nextDate().toString()}`);
  }

  async handleDailyAyahBroadcast() {
    try {
      await this.waitIfFiredEarly();

      const tehranNow = formatTehranDateTime(new Date());
      this.logger.log(`Starting daily Ayah broadcast at ${tehranNow} (${TEHRAN_TZ})...`);

      const allUsers = await this.userService.getDailyAyahUsers();

      if (allUsers.length === 0) {
        this.logger.log('No active users for daily broadcast');
        return;
      }

      this.logger.log(`Broadcasting to ${allUsers.length} users`);

      await this.ayahQueueProducer.broadcastAyah(allUsers.map((user) => user.chatId));
      this.logger.log(`Daily Persian Ayah broadcast to ${allUsers.length} users`);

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

  private async waitIfFiredEarly() {
    const hour = this.configService.get<number>('scheduler.sendAyahHour', 9);
    const minute = this.configService.get<number>('scheduler.sendAyahMinute', 0);
    const delayMs = millisecondsUntilTehranTime(hour, minute);

    if (delayMs > 0 && delayMs <= EARLY_FIRE_GRACE_MS) {
      this.logger.warn(
        `Daily broadcast fired ${Math.ceil(delayMs / 1000)}s early; waiting until ${hour}:${String(minute).padStart(2, '0')} ${TEHRAN_TZ}`,
      );
      await sleep(delayMs);
    }
  }
}

function getTehranClock(date = new Date()): { hour: number; minute: number; second: number } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TEHRAN_TZ,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value || 0);
  return {
    hour: read('hour'),
    minute: read('minute'),
    second: read('second'),
  };
}

function millisecondsUntilTehranTime(hour: number, minute: number, date = new Date()): number {
  const clock = getTehranClock(date);
  const nowSeconds = clock.hour * 3600 + clock.minute * 60 + clock.second;
  const targetSeconds = hour * 3600 + minute * 60;
  return (targetSeconds - nowSeconds) * 1000 - date.getMilliseconds();
}

function formatTehranDateTime(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TEHRAN_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
