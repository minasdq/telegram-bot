import { Injectable, Logger } from '@nestjs/common';
import { UserService } from '../users/user.service';
import { AyahQueueProducer } from '../queue/producers/ayah-queue.producer';
import { Context, Telegraf } from 'telegraf';
import { UserLanguage } from '../users/user.interface';
import {
  MESSAGES,
  languageInlineKeyboard,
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

      const user = await this.userService.getOrCreateUser(chatId);

      await ctx.reply(MESSAGES.en.welcome, {
        parse_mode: 'Markdown',
        reply_markup: languageInlineKeyboard(),
      });
      await this.replyWithMenu(ctx, user.language, this.copy(user.language).menuReady);
    } catch (error) {
      this.logger.error('Error in handleStart', error);
      await ctx.reply(MESSAGES.en.errorMessage, {
        reply_markup: mainMenuKeyboard(UserLanguage.FARSI),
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
      if (menuAction?.action === 'ayah') {
        await this.userService.setUserLanguage(chatId, menuAction.language);
        const queueMsg =
          menuAction.language === UserLanguage.FARSI
            ? MESSAGES.fa.queueAdded
            : MESSAGES.en.queueAdded;
        await this.replyWithMenu(ctx, menuAction.language, queueMsg);
        await this.ayahQueueProducer.addAyahJob(chatId, menuAction.language, 'user_requested');
        return;
      }

      if (menuAction?.action === 'istikhara') {
        return this.queueIstikhara(ctx, chatId, menuAction.language);
      }

      if (menuAction?.action === 'language') {
        return this.promptLanguage(ctx, menuAction.language);
      }

      // For any other text, inform user
      const errorMsg =
        user.language === UserLanguage.FARSI
          ? MESSAGES.fa.invalidCommand
          : MESSAGES.en.invalidCommand;

      await this.replyWithMenu(ctx, user.language, errorMsg);
    } catch (error) {
      this.logger.error('Error in handleText', error);
      await this.replyWithMenu(ctx, UserLanguage.FARSI, MESSAGES.fa.errorMessage);
    }
  }

  private resolveAyahLanguage(callbackData: string, fallback: UserLanguage): UserLanguage {
    const [, language] = callbackData.split(':');

    if (language === UserLanguage.FARSI || language === UserLanguage.ENGLISH) {
      return language;
    }

    return fallback;
  }

  private async handleAyahCommand(ctx: Context) {
    try {
      const chatId = ctx.chat?.id;
      if (!chatId) {
        return;
      }

      const user = await this.userService.getOrCreateUser(chatId);
      const queueMsg =
        user.language === UserLanguage.FARSI ? MESSAGES.fa.queueAdded : MESSAGES.en.queueAdded;

      await this.replyWithMenu(ctx, user.language, queueMsg);
      await this.ayahQueueProducer.addAyahJob(chatId, user.language, 'user_requested');
    } catch (error) {
      this.logger.error('Error in handleAyahCommand', error);
      await this.replyWithMenu(ctx, UserLanguage.FARSI, MESSAGES.fa.errorMessage);
    }
  }

  private async handleIstikharaCommand(ctx: Context) {
    try {
      const chatId = ctx.chat?.id;
      if (!chatId) {
        return;
      }

      const user = await this.userService.getOrCreateUser(chatId);
      await this.queueIstikhara(ctx, chatId, user.language);
    } catch (error) {
      this.logger.error('Error in handleIstikharaCommand', error);
      await this.replyWithMenu(ctx, UserLanguage.FARSI, MESSAGES.fa.errorMessage);
    }
  }

  private copy(language: UserLanguage) {
    return language === UserLanguage.FARSI ? MESSAGES.fa : MESSAGES.en;
  }

  private async replyWithMenu(ctx: Context, language: UserLanguage, text: string) {
    await ctx.reply(text, {
      reply_markup: mainMenuKeyboard(language),
    });
  }

  private async showMainMenu(ctx: Context, language: UserLanguage) {
    const copy = language === UserLanguage.FARSI ? MESSAGES.fa : MESSAGES.en;

    if (ctx.callbackQuery) {
      await ctx
        .editMessageText(copy.languageSelected, {
          reply_markup: { inline_keyboard: [] },
        })
        .catch((error) => {
          this.logger.debug('Could not update language message', error);
        });
    }

    await ctx.reply(copy.menuReady, {
      reply_markup: mainMenuKeyboard(language),
    });
  }

  private async promptLanguage(ctx: Context, language: UserLanguage) {
    const text =
      language === UserLanguage.FARSI ? MESSAGES.fa.chooseLanguage : MESSAGES.en.chooseLanguage;

    await ctx.reply(text, {
      reply_markup: languageInlineKeyboard(),
    });
    await this.replyWithMenu(ctx, language, this.copy(language).menuReady);
  }

  private async queueIstikhara(ctx: Context, chatId: number, language: UserLanguage) {
    await this.userService.setUserLanguage(chatId, language);

    const queueMsg =
      language === UserLanguage.FARSI ? MESSAGES.fa.istikharaQueued : MESSAGES.en.istikharaQueued;

    if (ctx.callbackQuery) {
      await ctx.answerCbQuery(queueMsg);
    }

    await this.replyWithMenu(ctx, language, queueMsg);

    await this.ayahQueueProducer.addAyahJob(chatId, language, 'istikhara');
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
      let user = await this.userService.getOrCreateUser(chatId);

      // Handle language selection
      if (data === 'lang_fa') {
        user = await this.userService.setUserLanguage(chatId, UserLanguage.FARSI);
        await ctx.answerCbQuery('✅ زبان فارسی انتخاب شد');
        await this.showMainMenu(ctx, UserLanguage.FARSI);
      } else if (data === 'lang_en') {
        user = await this.userService.setUserLanguage(chatId, UserLanguage.ENGLISH);
        await ctx.answerCbQuery('✅ English selected');
        await this.showMainMenu(ctx, UserLanguage.ENGLISH);
      } else if (data === 'send_another_ayah' || data.startsWith('send_another_ayah:')) {
        const language = this.resolveAyahLanguage(data, user.language);

        await this.userService.setUserLanguage(chatId, language);

        const queueMsg =
          language === UserLanguage.FARSI ? MESSAGES.fa.queueAdded : MESSAGES.en.queueAdded;

        await ctx.answerCbQuery(queueMsg);
        await this.replyWithMenu(ctx, language, queueMsg);
        await this.ayahQueueProducer.addAyahJob(chatId, language, 'user_requested');
      } else if (data === 'istikhara' || data.startsWith('istikhara:')) {
        const language = this.resolveAyahLanguage(data, user.language);
        await this.queueIstikhara(ctx, chatId, language);
      }
    } catch (error) {
      this.logger.error('Error in handleCallbackQuery', error);
      await ctx.answerCbQuery(MESSAGES.en.errorMessage, { show_alert: true });
    }
  }
}
