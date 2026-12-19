import { Injectable, Logger } from '@nestjs/common';
import { UserService } from '../users/user.service';
import { AyahQueueProducer } from '../queue/producers/ayah-queue.producer';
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
  ) {}

  /**
   * Register all telegram handlers
   */
  registerHandlers(bot: Telegraf) {
    // Start command
    bot.start(this.handleStart.bind(this));
    bot.command('ayah', (ctx) => this.handleAyahCommand(ctx));
    bot.command('estekhare', (ctx) => this.handleIstikharaCommand(ctx));

    void bot.telegram
      .setMyCommands([
        { command: 'start', description: 'شروع / Start' },
        { command: 'ayah', description: 'دریافت آیه' },
        { command: 'estekhare', description: 'استخاره' },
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

      await this.userService.getOrCreateUser(chatId);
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

      // Ensure user exists
      const user = await this.userService.getOrCreateUser(chatId);

      if (text.toLowerCase().startsWith('/')) {
        if (text.toLowerCase().startsWith('/start')) {
          return this.handleStart(ctx);
        }
        return;
      }

      const menuAction = matchMenuAction(text);
      if (menuAction === 'ayah') {
        await this.replyWithMenu(ctx, MESSAGES.fa.queueAdded);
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

      await this.userService.getOrCreateUser(chatId);
      await this.replyWithMenu(ctx, MESSAGES.fa.queueAdded);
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

      await this.userService.getOrCreateUser(chatId);
      await this.showIstikharaPreparation(ctx);
    } catch (error) {
      this.logger.error('Error in handleIstikharaCommand', error);
      await this.replyWithMenu(ctx, MESSAGES.fa.errorMessage);
    }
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

      // Ensure user exists
      await this.userService.getOrCreateUser(chatId);

      if (data === 'send_another_ayah' || data.startsWith('send_another_ayah:')) {
        const queueMsg = MESSAGES.fa.queueAdded;
        await ctx.answerCbQuery(queueMsg);
        await this.replyWithMenu(ctx, queueMsg);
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
}
