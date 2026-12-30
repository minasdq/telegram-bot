import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UserService } from '../users/user.service';
import { AyahQueueProducer } from '../queue/producers/ayah-queue.producer';
import { TelegramService } from './telegram.service';
import { Context, Telegraf } from 'telegraf';
import {
  istikharaConfirmationKeyboard,
  MESSAGES,
  mainMenuKeyboard,
  matchMenuAction,
} from './constants/messages';

@Injectable()
export class TelegramListener {
  private readonly logger = new Logger(TelegramListener.name);

  constructor(
    private readonly userService: UserService,
    private readonly ayahQueueProducer: AyahQueueProducer,
    private readonly telegramService: TelegramService,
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
    bot.command('myid', (ctx) => this.handleMyIdCommand(ctx));
    bot.command('stats', (ctx) => this.handleStatsCommand(ctx));

    void bot.telegram
      .setMyCommands([
        { command: 'start', description: 'شروع / Start' },
        { command: 'ayah', description: 'دریافت آیه' },
        { command: 'estekhare', description: 'استخاره' },
        { command: 'myid', description: 'نمایش آیدی عددی' },
      ])
      .catch((error) => this.logger.error('Failed to set bot commands', error));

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
        parse_mode: 'Markdown',
        reply_markup: mainMenuKeyboard(),
      });
    } catch (error) {
      this.logger.error('Error in handleStart', error);
      await ctx.reply(MESSAGES.fa.errorMessage, {
        reply_markup: mainMenuKeyboard(),
      });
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
        if (command === '/myid') {
          return this.handleMyIdCommand(ctx);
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

  private async handleMyIdCommand(ctx: Context) {
    const chatId = ctx.chat?.id;
    if (!chatId) {
      return;
    }

    await ctx.reply(`آیدی عددی شما:\n\`${chatId}\``, {
      parse_mode: 'Markdown',
      reply_markup: mainMenuKeyboard(),
    });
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
    await ctx.reply(`📊 تعداد کاربران ربات: ${totalUsers}`, {
      reply_markup: mainMenuKeyboard(),
    });
  }

  private async replyWithMenu(ctx: Context, text: string) {
    await ctx.reply(text, {
      reply_markup: mainMenuKeyboard(),
    });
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
    await this.replyWithMenu(ctx, MESSAGES.fa.istikharaQueued);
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

      if (data === 'send_another_ayah' || data.startsWith('send_another_ayah:')) {
        await ctx.answerCbQuery();
        await this.ayahQueueProducer.addAyahJob(chatId, 'user_requested');
      } else if (data === 'istikhara' || data.startsWith('istikhara:')) {
        await this.showIstikharaPreparation(ctx);
      } else if (data === 'confirm_istikhara') {
        await this.confirmIstikhara(ctx, chatId);
      } else if (data === 'lang_fa' || data === 'lang_en') {
        await ctx.answerCbQuery('ربات فقط به زبان فارسی ارائه می‌شود.');
        await this.replyWithMenu(ctx, MESSAGES.fa.menuReady);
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
