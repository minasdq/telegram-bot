import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { QuranService } from '../../quran/quran.service';
import { TelegramService } from '../../telegram/telegram.service';
import { AyahQueueJob } from '../interfaces/queue.interface';
import { AYAH_QUEUE_NAME } from '../queue.constants';
import { mainMenuKeyboard } from '../../telegram/constants/messages';
import { AyahWithTranslation } from '../../quran/quran.interface';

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

      if (type === 'istikhara') {
        const message = await this.formatIstikhara();
        await this.telegramService.sendMessage(chatId, message, {
          parse_mode: 'Markdown',
          reply_markup: mainMenuKeyboard(),
        });
      } else {
        await this.sendAyahWithRecitation(chatId);
      }

      this.logger.log(`Ayah sent successfully to user ${chatId}`);
      return { success: true, chatId, type };
    } catch (error) {
      this.logger.error(`Error processing Ayah job for user ${chatId}`, error);
      throw error;
    }
  }

  private async sendAyahWithRecitation(chatId: number) {
    const ayah = await this.quranService.getRandomAyah();
    const voiceMessageId = await this.sendMinshawiVoice(chatId, ayah);

    await this.telegramService.sendMessage(chatId, this.quranService.formatAyahMessage(ayah), {
      parse_mode: 'Markdown',
      reply_markup: mainMenuKeyboard(),
      ...(voiceMessageId ? { reply_to_message_id: voiceMessageId } : {}),
    });
  }

  private async sendMinshawiVoice(
    chatId: number,
    ayah: AyahWithTranslation,
  ): Promise<number | undefined> {
    try {
      const recitation = await this.quranService.downloadMinshawiRecitation(
        ayah.ayah.surah.number,
        ayah.ayah.numberInSurah,
      );
      const voiceMessage = await this.telegramService.sendVoice(
        chatId,
        recitation.buffer,
        recitation.filename,
        {
          caption: '🎧 تلاوت محمد صدیق المنشاوی',
        },
      );
      return voiceMessage?.message_id;
    } catch (error) {
      this.logger.error(`Failed to send Minshawi recitation to ${chatId}`, error);
      return undefined;
    }
  }

  private async formatIstikhara(): Promise<string> {
    const { ayah, result } = await this.quranService.getIstikhara();
    return this.quranService.formatIstikharaMessage(ayah, result);
  }
}
