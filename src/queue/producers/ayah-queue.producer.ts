import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { AyahJobType, AyahQueueJob } from '../interfaces/queue.interface';
import { AYAH_QUEUE_NAME } from '../queue.constants';

@Injectable()
export class AyahQueueProducer {
  private readonly logger = new Logger(AyahQueueProducer.name);

  constructor(@InjectQueue(AYAH_QUEUE_NAME) private ayahQueue: Queue<AyahQueueJob>) {}

  /**
   * Add Ayah job to queue
   */
  async addAyahJob(
    chatId: number,
    type: AyahJobType = 'user_requested',
    delay = 0,
    extra: Pick<AyahQueueJob, 'surahNumber' | 'ayahNumber'> = {},
  ): Promise<any> {
    try {
      const job = await this.ayahQueue.add(
        'send-ayah',
        {
          chatId,
          type,
          timestamp: Date.now(),
          ...extra,
        },
        {
          delay,
          priority: type === 'daily' ? 10 : 5,
          jobId: `${type}-${chatId}-${Date.now()}`,
        },
      );

      this.logger.log(`Ayah job added to queue: ${job.id} for user ${chatId} (${type})`);
      return job;
    } catch (error) {
      this.logger.error(`Error adding Ayah job to queue for user ${chatId}`, error);
      throw error;
    }
  }

  /**
   * Add multiple Ayah jobs for broadcast
   */
  async broadcastAyah(chatIds: number[], delay = 0): Promise<any[]> {
    try {
      const jobs = await Promise.all(
        chatIds.map((chatId, index) => this.addAyahJob(chatId, 'daily', delay + index * 1000)),
      );

      this.logger.log(`Broadcast Ayah job added for ${chatIds.length} users`);
      return jobs;
    } catch (error) {
      this.logger.error('Error broadcasting Ayah jobs', error);
      throw error;
    }
  }

  /**
   * Get queue stats
   */
  async getQueueStats(): Promise<any> {
    const counts = await this.ayahQueue.getJobCounts();
    return {
      queue: AYAH_QUEUE_NAME,
      ...counts,
    };
  }

  /**
   * Clear queue (for debugging)
   */
  async clearQueue(): Promise<void> {
    await this.ayahQueue.clean(0, 'completed');
    await this.ayahQueue.clean(0, 'failed');
    this.logger.log('Queue cleared');
  }
}
