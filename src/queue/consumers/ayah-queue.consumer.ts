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
    const { chatId, language, type } = job.data;

    try {
      this.logger.log(`Processing ${type} Ayah job for user ${chatId} in language ${language}`);

      // Get random Ayah with translation
      const ayah = await this.quranService.getRandomAyah(language);

      let message = this.quranService.formatAyahMessage(ayah, language);

      if (type === 'istikhara') {
        const tafsir = await this.quranService.getTafsir(
          ayah.ayah.surah.number,
          ayah.ayah.numberInSurah,
          language,
        );
        message = this.quranService.formatIstikharaMessage(ayah, language, tafsir);
      }

      await this.telegramService.sendMessage(chatId, message, {
        parse_mode: 'Markdown',
        reply_markup: mainMenuKeyboard(language),
      });

      this.logger.log(`Ayah sent successfully to user ${chatId}`);
      return { success: true, chatId, type };
    } catch (error) {
      this.logger.error(`Error processing Ayah job for user ${chatId}`, error);
      throw error;
    }
  }
}
