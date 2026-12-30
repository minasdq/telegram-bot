import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { QuranService } from '../../quran/quran.service';
import { TelegramService } from '../../telegram/telegram.service';
import { UserService } from '../../users/user.service';
import { AyahQueueJob } from '../interfaces/queue.interface';
import { AYAH_QUEUE_NAME } from '../queue.constants';
import { fitTelegramCaption, inputMenuKeyboard } from '../../telegram/constants/messages';
import { AyahWithTranslation } from '../../quran/quran.interface';
import { formatAyahId, parseAyahId } from '../../quran/ayah-reference';
import { getReciter } from '../../quran/reciters';
import { UserSession } from '../../users/user.interface';

@Processor(AYAH_QUEUE_NAME)
export class AyahQueueConsumer {
  private readonly logger = new Logger(AyahQueueConsumer.name);

  constructor(
    private readonly quranService: QuranService,
    private readonly telegramService: TelegramService,
    private readonly userService: UserService,
  ) {}

  /**
   * Process Ayah queue job
   */
  @Process('send-ayah')
  async processAyahJob(job: Job<AyahQueueJob>) {
    const { chatId, type } = job.data;

    try {
      this.logger.log(`Processing ${type} Ayah job for user ${chatId}`);
      const user = await this.resolveUser(chatId);

      if (type === 'daily' && !user.dailyAyahEnabled) {
        this.logger.log(`Skipped daily Ayah for user ${chatId}; daily messages are disabled`);
        return { success: true, chatId, type, skipped: true };
      }

      if (type === 'istikhara') {
        await this.sendIstikhara(chatId, user);
      } else {
        await this.sendAyahWithRecitation(chatId, user, job.data);
      }

      this.logger.log(`Ayah sent successfully to user ${chatId}`);
      return { success: true, chatId, type };
    } catch (error) {
      this.logger.error(`Error processing Ayah job for user ${chatId}`, error);
      throw error;
    }
  }

  private async sendAyahWithRecitation(chatId: number, user: UserSession, job: AyahQueueJob) {
    const ayah = await this.resolveAyah(user, job);
    const reciter = getReciter(user.reciterId);

    await this.userService.updateUser(chatId, {
      lastAyahId: formatAyahId(ayah.ayah.surah.number, ayah.ayah.numberInSurah),
    });

    await this.sendCombinedAyahMessage(
      chatId,
      ayah,
      reciter.id,
      this.quranService.formatAyahMessage(ayah),
    );
  }

  private async sendIstikhara(chatId: number, user: UserSession) {
    const { ayah, result } = await this.quranService.getIstikhara();
    const reciter = getReciter(user.reciterId);

    await this.userService.updateUser(chatId, {
      lastAyahId: formatAyahId(ayah.ayah.surah.number, ayah.ayah.numberInSurah),
    });

    await this.sendCombinedAyahMessage(
      chatId,
      ayah,
      reciter.id,
      this.quranService.formatIstikharaMessage(ayah, result),
    );
  }

  private async sendCombinedAyahMessage(
    chatId: number,
    ayah: AyahWithTranslation,
    reciterId: string,
    text: string,
  ) {
    const caption = fitTelegramCaption(text);

    try {
      const recitation = await this.quranService.downloadRecitation(
        ayah.ayah.surah.number,
        ayah.ayah.numberInSurah,
        reciterId,
      );
      await this.telegramService.sendVoice(chatId, recitation.buffer, recitation.filename, {
        caption,
        parse_mode: 'HTML',
        reply_markup: inputMenuKeyboard(),
      });
      return;
    } catch (error) {
      this.logger.error(`Failed to send recitation to ${chatId}`, error);
    }

    await this.telegramService.sendMessage(chatId, text, {
      parse_mode: 'HTML',
      reply_markup: inputMenuKeyboard(),
    });
  }

  private async resolveAyah(user: UserSession, job: AyahQueueJob): Promise<AyahWithTranslation> {
    if (job.type === 'specific' && job.surahNumber && job.ayahNumber) {
      return this.quranService.getAyahByReference(job.surahNumber, job.ayahNumber);
    }

    if (job.type === 'repeat') {
      const lastAyah = parseAyahId(user.lastAyahId);
      if (!lastAyah) {
        throw new Error('No previous ayah to repeat');
      }
      return this.quranService.getAyahByReference(lastAyah.surahNumber, lastAyah.ayahNumber);
    }

    return this.quranService.getRandomAyah();
  }

  private async resolveUser(chatId: number): Promise<UserSession> {
    const existing = await this.userService.getUser(chatId);
    if (existing) {
      return existing;
    }

    const created = await this.userService.getOrCreateUser(chatId);
    return created.user;
  }
}
