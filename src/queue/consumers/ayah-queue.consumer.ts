import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { QuranService } from '../../quran/quran.service';
import { TelegramService } from '../../telegram/telegram.service';
import { AyahQueueJob } from '../interfaces/queue.interface';
import { AYAH_QUEUE_NAME } from '../queue.constants';
import { UserLanguage } from '../../users/user.interface';
import { BUTTONS } from '../../telegram/constants/messages';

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

      // Format message
      const message = this.quranService.formatAyahMessage(ayah, language);

      // Send to user
      await this.telegramService.sendMessage(chatId, message, {
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [
            [
              {
                text:
                  language === UserLanguage.FARSI ? BUTTONS.fa.anotherAyah : BUTTONS.en.anotherAyah,
                callback_data: `send_another_ayah:${language}`,
              },
            ],
          ],
        },
      });

      this.logger.log(`Ayah sent successfully to user ${chatId}`);
      return { success: true, chatId, type };
    } catch (error) {
      this.logger.error(`Error processing Ayah job for user ${chatId}`, error);
      throw error;
    }
  }
}
