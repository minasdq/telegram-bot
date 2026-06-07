import { Injectable, Logger } from '@nestjs/common';
import { UserService } from '../users/user.service';
import { AyahQueueProducer } from '../queue/producers/ayah-queue.producer';
import { Context, Telegraf } from 'telegraf';
import { UserLanguage } from '../users/user.interface';
import { MESSAGES, BUTTONS } from './constants/messages';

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

      // Get or create user
      await this.userService.getOrCreateUser(chatId);

      // Send welcome message
      await ctx.reply(MESSAGES.en.welcome, {
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: BUTTONS.fa.farsi,
                callback_data: 'lang_fa',
              },
              {
                text: BUTTONS.en.english,
                callback_data: 'lang_en',
              },
            ],
          ],
        },
      });
    } catch (error) {
      this.logger.error('Error in handleStart', error);
      await ctx.reply(MESSAGES.en.errorMessage);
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

      // Check for commands
      if (text.toLowerCase().startsWith('/start')) {
        return this.handleStart(ctx);
      }

      // For any other text, inform user
      const errorMsg =
        user.language === UserLanguage.FARSI
          ? MESSAGES.fa.invalidCommand
          : MESSAGES.en.invalidCommand;

      await ctx.reply(errorMsg);
    } catch (error) {
      this.logger.error('Error in handleText', error);
      await ctx.reply(MESSAGES.en.errorMessage);
    }
  }

  private resolveAyahLanguage(callbackData: string, fallback: UserLanguage): UserLanguage {
    const [, language] = callbackData.split(':');

    if (language === UserLanguage.FARSI || language === UserLanguage.ENGLISH) {
      return language;
    }

    return fallback;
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

        await this.ayahQueueProducer.addAyahJob(chatId, UserLanguage.FARSI, 'user_requested', 2000);

        await ctx.editMessageText(MESSAGES.fa.languageSelected, {
          parse_mode: 'Markdown',
        });
      } else if (data === 'lang_en') {
        user = await this.userService.setUserLanguage(chatId, UserLanguage.ENGLISH);
        await ctx.answerCbQuery('✅ English selected');

        await this.ayahQueueProducer.addAyahJob(
          chatId,
          UserLanguage.ENGLISH,
          'user_requested',
          2000,
        );

        await ctx.editMessageText(MESSAGES.en.languageSelected, {
          parse_mode: 'Markdown',
        });
      } else if (data === 'send_another_ayah' || data.startsWith('send_another_ayah:')) {
        const language = this.resolveAyahLanguage(data, user.language);

        await this.userService.setUserLanguage(chatId, language);

        const queueMsg =
          language === UserLanguage.FARSI ? MESSAGES.fa.queueAdded : MESSAGES.en.queueAdded;

        await ctx.answerCbQuery(queueMsg);
        await this.ayahQueueProducer.addAyahJob(chatId, language, 'user_requested');
      }
    } catch (error) {
      this.logger.error('Error in handleCallbackQuery', error);
      await ctx.answerCbQuery(MESSAGES.en.errorMessage, { show_alert: true });
    }
  }
}
