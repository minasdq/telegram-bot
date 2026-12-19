import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { QuranService } from '../../quran/quran.service';
import { TelegramService } from '../../telegram/telegram.service';
import { AyahQueueJob } from '../interfaces/queue.interface';
import { AYAH_QUEUE_NAME } from '../queue.constants';
import { mainMenuKeyboard } from '../../telegram/constants/messages';

@Processor(AYAH_QUEUE_NAME)
export class AyahQueueConsumer {
  private readonly logger = new Logger(AyahQueueConsumer.name);

  constructor(
    private readonly quranService: QuranService,
    private readonly telegramService: TelegramService,
  ) {}

  /**
   * Process Ayah queue job
   */
  @Process('send-ayah')
  async processAyahJob(job: Job<AyahQueueJob>) {
    const { chatId, type } = job.data;

    try {
      this.logger.log(`Processing ${type} Ayah job for user ${chatId}`);

      const message =
        type === 'istikhara'
          ? await this.formatIstikhara()
          : this.quranService.formatAyahMessage(await this.quranService.getRandomAyah());

      await this.telegramService.sendMessage(chatId, message, {
        parse_mode: 'Markdown',
        reply_markup: mainMenuKeyboard(),
      });

      this.logger.log(`Ayah sent successfully to user ${chatId}`);
      return { success: true, chatId, type };
    } catch (error) {
      this.logger.error(`Error processing Ayah job for user ${chatId}`, error);
      throw error;
    }
  }

  private async formatIstikhara(): Promise<string> {
    const { ayah, result } = await this.quranService.getIstikhara();
    return this.quranService.formatIstikharaMessage(ayah, result);
  }
}
