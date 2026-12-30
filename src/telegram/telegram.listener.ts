import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UserService } from '../users/user.service';
import { AyahQueueProducer } from '../queue/producers/ayah-queue.producer';
import { TelegramService } from './telegram.service';
import { QuranService } from '../quran/quran.service';
import { Context, Telegraf } from 'telegraf';
import {
  helpKeyboard,
  inputMenuKeyboard,
  istikharaConfirmationKeyboard,
  MESSAGES,
  mainMenuKeyboard,
  matchMenuAction,
  reciterKeyboard,
} from './constants/messages';
import { getReciter, isReciterId } from '../quran/reciters';
import { parseAyahReference } from '../quran/ayah-reference';
import { UserSession } from '../users/user.interface';

const SAMPLE_SURAH = 1;
const SAMPLE_AYAH = 1;

@Injectable()
export class TelegramListener {
  private readonly logger = new Logger(TelegramListener.name);

  constructor(
    private readonly userService: UserService,
    private readonly ayahQueueProducer: AyahQueueProducer,
    private readonly telegramService: TelegramService,
    private readonly quranService: QuranService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Register all telegram handlers
   */
  registerHandlers(bot: Telegraf) {
    // Start command
    bot.start(this.handleStart.bind(this));
    bot.command('ayah', (ctx) => this.handleAyahCommand(ctx));
    bot.command('estekhare', (ctx) => this.handleIstikharaCommand(ctx));
    bot.command('qari', (ctx) => this.handleReciterCommand(ctx));
    bot.command('help', (ctx) => this.handleHelpCommand(ctx));
    bot.command('stats', (ctx) => this.handleStatsCommand(ctx));

    void this.setBotCommands(bot);

    // Message handler
    bot.on('text', this.handleText.bind(this));

    // Callback query handler
    bot.on('callback_query', this.handleCallbackQuery.bind(this));

    // Error handler
    bot.catch((err, ctx) => {
      this.logger.error('Telegram handler error', err);
    });

    this.logger.log('✅ All Telegram handlers registered');
  }

  private async setBotCommands(bot: Telegraf, attempts = 5) {
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        await bot.telegram.deleteMyCommands();
        await bot.telegram.setMyCommands([
          { command: 'start', description: 'شروع / Start' },
          { command: 'ayah', description: 'آیه جدید' },
          { command: 'estekhare', description: 'استخاره' },
          { command: 'qari', description: 'انتخاب قاری' },
          { command: 'help', description: 'راهنما' },
        ]);
        await bot.telegram.setChatMenuButton({
          menuButton: { type: 'commands' },
        });
        return;
      } catch (error) {
        this.logger.error(`Failed to set bot commands (attempt ${attempt}/${attempts})`, error);
        if (attempt === attempts) {
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
      }
    }
  }

  /**
   * Handle /start command
   */
  private async handleStart(ctx: Context) {
    try {
      const chatId = ctx.chat?.id;

      if (!chatId) {
        return;
      }

      this.logger.log(`User ${chatId} started the bot`);

      await this.ensureUser(ctx, chatId);
      await ctx.reply(MESSAGES.fa.welcome, {
        reply_markup: mainMenuKeyboard(),
      });
      await this.showInputMenu(ctx);
    } catch (error) {
      this.logger.error('Error in handleStart', error);
      await this.replyWithMenu(ctx, MESSAGES.fa.errorMessage);
    }
  }

  private async showInputMenu(ctx: Context) {
    try {
      const sent = await ctx.reply('\u2060', {
        reply_markup: inputMenuKeyboard(),
      });

      if (ctx.chat?.id) {
        await ctx.telegram.deleteMessage(ctx.chat.id, sent.message_id);
      }
    } catch (error) {
      this.logger.warn('Failed to show input menu keyboard', error);
    }
  }

  /**
   * Handle text messages
   */
  private async handleText(ctx: Context) {
    try {
      const chatId = ctx.chat?.id;
      const message = ctx.message;

      if (!chatId || !message || !('text' in message)) {
        return;
      }

      const text = message.text;

      this.logger.debug(`Received message from ${chatId}: ${text}`);

      await this.ensureUser(ctx, chatId);

      if (text.toLowerCase().startsWith('/')) {
        const command = text.split(/\s+/)[0].toLowerCase().replace(/@\w+$/, '');
        if (command === '/start') {
          return this.handleStart(ctx);
        }
        if (command === '/stats') {
          return this.handleStatsCommand(ctx);
        }
        return;
      }

      const menuAction = matchMenuAction(text);
      if (menuAction === 'ayah') {
        await this.ayahQueueProducer.addAyahJob(chatId, 'user_requested');
        return;
      }

      if (menuAction === 'istikhara') {
        return this.showIstikharaPreparation(ctx);
      }

      if (menuAction === 'reciter') {
        return this.showReciterPicker(ctx, chatId);
      }

      if (menuAction === 'help') {
        return this.showHelp(ctx, chatId);
      }

      const ayahReference = parseAyahReference(text);
      if (ayahReference) {
        await this.handleSpecificAyah(
          ctx,
          chatId,
          ayahReference.surahNumber,
          ayahReference.ayahNumber,
        );
        return;
      }

      await this.replyWithMenu(ctx, MESSAGES.fa.invalidCommand);
    } catch (error) {
      this.logger.error('Error in handleText', error);
      await this.replyWithMenu(ctx, MESSAGES.fa.errorMessage);
    }
  }

  private async handleAyahCommand(ctx: Context) {
    try {
      const chatId = ctx.chat?.id;
      if (!chatId) {
        return;
      }

      await this.ensureUser(ctx, chatId);

      const payload = ctx.message && 'text' in ctx.message ? ctx.message.text : '';
      const reference = parseAyahReference(payload.replace(/^\/ayah(@\w+)?/i, '').trim());
      if (reference) {
        await this.handleSpecificAyah(ctx, chatId, reference.surahNumber, reference.ayahNumber);
        return;
      }

      await this.ayahQueueProducer.addAyahJob(chatId, 'user_requested');
    } catch (error) {
      this.logger.error('Error in handleAyahCommand', error);
      await this.replyWithMenu(ctx, MESSAGES.fa.errorMessage);
    }
  }

  private async handleIstikharaCommand(ctx: Context) {
    try {
      const chatId = ctx.chat?.id;
      if (!chatId) {
        return;
      }

      await this.ensureUser(ctx, chatId);
      await this.showIstikharaPreparation(ctx);
    } catch (error) {
      this.logger.error('Error in handleIstikharaCommand', error);
      await this.replyWithMenu(ctx, MESSAGES.fa.errorMessage);
    }
  }

  private async handleReciterCommand(ctx: Context) {
    try {
      const chatId = ctx.chat?.id;
      if (!chatId) {
        return;
      }

      await this.ensureUser(ctx, chatId);
      await this.showReciterPicker(ctx, chatId);
    } catch (error) {
      this.logger.error('Error in handleReciterCommand', error);
      await this.replyWithMenu(ctx, MESSAGES.fa.errorMessage);
    }
  }

  private async handleHelpCommand(ctx: Context) {
    try {
      const chatId = ctx.chat?.id;
      if (!chatId) {
        return;
      }

      await this.ensureUser(ctx, chatId);
      await this.showHelp(ctx, chatId);
    } catch (error) {
      this.logger.error('Error in handleHelpCommand', error);
      await this.replyWithMenu(ctx, MESSAGES.fa.errorMessage);
    }
  }

  private async handleStatsCommand(ctx: Context) {
    const chatId = ctx.chat?.id;
    if (!chatId) {
      return;
    }

    if (!this.isAdmin(chatId)) {
      await this.replyWithMenu(ctx, MESSAGES.fa.invalidCommand);
      return;
    }

    const totalUsers = await this.userService.getUserCount();
    await ctx.reply(`📊 تعداد کاربران ربات: ${totalUsers}`);
  }

  private async replyWithMenu(ctx: Context, text: string) {
    await ctx.reply(text);
  }

  private async showIstikharaPreparation(ctx: Context) {
    if (ctx.callbackQuery) {
      await ctx.answerCbQuery();
    }

    await ctx.reply(MESSAGES.fa.istikharaPreparation, {
      parse_mode: 'HTML',
      reply_markup: istikharaConfirmationKeyboard(),
    });
  }

  private async confirmIstikhara(ctx: Context, chatId: number) {
    await this.ayahQueueProducer.addAyahJob(chatId, 'istikhara');
    await ctx.answerCbQuery();
    await ctx.editMessageReplyMarkup({ inline_keyboard: [] });
  }

  private async showReciterPicker(ctx: Context, chatId: number) {
    const user = await this.requireUser(chatId);
    await ctx.reply(MESSAGES.fa.reciterPrompt, {
      reply_markup: reciterKeyboard(user.reciterId),
    });
  }

  private async showHelp(ctx: Context, chatId: number) {
    const user = await this.requireUser(chatId);
    const reciter = getReciter(user.reciterId);
    await ctx.reply(MESSAGES.fa.help(reciter.name, user.dailyAyahEnabled), {
      reply_markup: helpKeyboard(user.dailyAyahEnabled),
    });
  }

  private async handleSpecificAyah(
    ctx: Context,
    chatId: number,
    surahNumber: number,
    ayahNumber: number,
  ) {
    const isValid = await this.quranService.isValidAyahReference(surahNumber, ayahNumber);
    if (!isValid) {
      await this.replyWithMenu(ctx, MESSAGES.fa.invalidAyahReference);
      return;
    }

    await this.ayahQueueProducer.addAyahJob(chatId, 'specific', 0, {
      surahNumber,
      ayahNumber,
    });
  }

  private async selectReciter(ctx: Context, chatId: number, reciterId: string) {
    if (!isReciterId(reciterId)) {
      await ctx.answerCbQuery(MESSAGES.fa.errorMessage, { show_alert: true });
      return;
    }

    const reciter = getReciter(reciterId);
    await this.userService.updateUser(chatId, { reciterId: reciter.id });
    await ctx.answerCbQuery(`قاری: ${reciter.shortName}`);

    try {
      await ctx.editMessageReplyMarkup(reciterKeyboard(reciter.id));
    } catch {
      // The original picker message may already be gone.
    }

    await ctx.reply(MESSAGES.fa.reciterSelected(reciter.name));

    try {
      const sample = await this.quranService.downloadRecitation(
        SAMPLE_SURAH,
        SAMPLE_AYAH,
        reciter.id,
      );
      await this.telegramService.sendVoice(chatId, sample.buffer, sample.filename, {
        caption: MESSAGES.fa.reciterSampleCaption(sample.reciterName),
        performer: sample.reciterName,
      });
    } catch (error) {
      this.logger.warn(`Failed to send reciter sample for ${chatId}`, error);
    }
  }

  private async toggleDailyAyah(ctx: Context, chatId: number, enabled: boolean) {
    await this.userService.updateUser(chatId, { dailyAyahEnabled: enabled });
    await ctx.answerCbQuery(enabled ? 'آیه روزانه روشن شد' : 'آیه روزانه خاموش شد');
    await this.replyWithMenu(ctx, enabled ? MESSAGES.fa.dailyEnabled : MESSAGES.fa.dailyDisabled);
  }

  private async repeatLastAyah(ctx: Context, chatId: number) {
    const user = await this.requireUser(chatId);
    if (!user.lastAyahId) {
      await ctx.answerCbQuery();
      await this.replyWithMenu(ctx, MESSAGES.fa.noLastAyah);
      return;
    }

    await ctx.answerCbQuery();
    await this.ayahQueueProducer.addAyahJob(chatId, 'repeat');
  }

  /**
   * Handle callback queries
   */
  private async handleCallbackQuery(ctx: Context) {
    try {
      const chatId = ctx.chat?.id;
      const callbackQuery = ctx.callbackQuery;

      if (!chatId || !callbackQuery || !('data' in callbackQuery)) {
        return;
      }

      const data = callbackQuery.data;
      this.logger.log(`Callback query from ${chatId}: ${data}`);

      await this.ensureUser(ctx, chatId);

      if (
        data === 'menu_ayah' ||
        data === 'send_another_ayah' ||
        data.startsWith('send_another_ayah:')
      ) {
        await ctx.answerCbQuery();
        await this.ayahQueueProducer.addAyahJob(chatId, 'user_requested');
      } else if (
        data === 'menu_istikhara' ||
        data === 'istikhara' ||
        data.startsWith('istikhara:')
      ) {
        await this.showIstikharaPreparation(ctx);
      } else if (data === 'menu_reciter') {
        await ctx.answerCbQuery();
        await this.showReciterPicker(ctx, chatId);
      } else if (data === 'menu_help') {
        await ctx.answerCbQuery();
        await this.showHelp(ctx, chatId);
      } else if (data === 'confirm_istikhara') {
        await this.confirmIstikhara(ctx, chatId);
      } else if (data.startsWith('reciter:')) {
        await this.selectReciter(ctx, chatId, data.slice('reciter:'.length));
      } else if (data === 'repeat_last_ayah') {
        await this.repeatLastAyah(ctx, chatId);
      } else if (data === 'daily_off') {
        await this.toggleDailyAyah(ctx, chatId, false);
      } else if (data === 'daily_on') {
        await this.toggleDailyAyah(ctx, chatId, true);
      } else if (data === 'lang_fa' || data === 'lang_en') {
        await ctx.answerCbQuery('ربات فقط به زبان فارسی ارائه می‌شود.');
        await this.replyWithMenu(ctx, MESSAGES.fa.welcome);
      } else {
        await ctx.answerCbQuery();
      }
    } catch (error) {
      this.logger.error('Error in handleCallbackQuery', error);
      await ctx.answerCbQuery(MESSAGES.fa.errorMessage, { show_alert: true });
    }
  }

  private async ensureUser(ctx: Context, chatId: number) {
    const { isNew } = await this.userService.getOrCreateUser(chatId, {
      firstName: ctx.from?.first_name,
      username: ctx.from?.username,
    });

    if (isNew) {
      await this.notifyAdminAboutNewUser(ctx, chatId);
    }
  }

  private async requireUser(chatId: number): Promise<UserSession> {
    const user = await this.userService.getUser(chatId);
    if (user) {
      return user;
    }

    const created = await this.userService.getOrCreateUser(chatId);
    return created.user;
  }

  private async notifyAdminAboutNewUser(ctx: Context, chatId: number) {
    const adminChatId = this.getAdminChatId();
    if (!adminChatId) {
      this.logger.warn('ADMIN_CHAT_ID is not set; skipped new-user notification');
      return;
    }

    if (adminChatId === chatId) {
      return;
    }

    const totalUsers = await this.userService.getUserCount();
    const name =
      [ctx.from?.first_name, ctx.from?.last_name].filter(Boolean).join(' ') || 'بدون نام';
    const username = ctx.from?.username ? `@${ctx.from.username}` : 'ندارد';

    const message = [
      '👤 کاربر جدید وارد ربات شد',
      '',
      `نام: ${name}`,
      `یوزرنیم: ${username}`,
      `آیدی: ${chatId}`,
      `تعداد کل کاربران: ${totalUsers}`,
    ].join('\n');

    try {
      await this.telegramService.sendMessage(adminChatId, message);
    } catch (error) {
      this.logger.error('Failed to notify admin about new user', error);
    }
  }

  private isAdmin(chatId: number): boolean {
    const adminChatId = this.getAdminChatId();
    return adminChatId !== null && adminChatId === chatId;
  }

  private getAdminChatId(): number | null {
    const raw = this.configService.get<string | number>('adminChatId');
    const adminChatId = Number(raw);
    return Number.isFinite(adminChatId) && adminChatId !== 0 ? adminChatId : null;
  }
}
