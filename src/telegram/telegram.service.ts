import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Input, Telegraf } from 'telegraf';
import { createTelegramProxyAgent, resolveTelegramProxyUrl } from './telegram-proxy';

export interface SendMessageOptions {
  parse_mode?: 'HTML' | 'Markdown' | 'MarkdownV2';
  reply_markup?: any;
  disable_web_page_preview?: boolean;
  reply_to_message_id?: number;
}

export interface SendVoiceOptions {
  caption?: string;
  parse_mode?: 'HTML' | 'Markdown' | 'MarkdownV2';
  reply_markup?: any;
  performer?: string;
  duration?: number;
}

@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name);
  private bot!: Telegraf;

  constructor(private configService: ConfigService) {
    this.initialize();
  }

  /**
   * Initialize Telegraf bot
   */
  private initialize() {
    const token = this.configService.get<string>('telegramBotToken');

    if (!token) {
      throw new Error('TELEGRAM_BOT_TOKEN is not defined');
    }

    const proxyAgent = createTelegramProxyAgent();
    this.bot = new Telegraf(
      token,
      proxyAgent ? { telegram: { agent: proxyAgent as never } } : undefined,
    );
    const proxyUrl = resolveTelegramProxyUrl();
    this.logger.log(
      proxyUrl
        ? `✅ Telegraf bot initialized via proxy ${proxyUrl}`
        : '✅ Telegraf bot initialized',
    );
  }

  /**
   * Get bot instance
   */
  getBot(): Telegraf {
    return this.bot;
  }

  /**
   * Send message to user
   */
  async sendMessage(chatId: number, text: string, options?: SendMessageOptions): Promise<any> {
    try {
      const response = await this.bot.telegram.sendMessage(chatId, text, options);
      this.logger.debug(`Message sent to ${chatId}`);
      return response;
    } catch (error) {
      this.logger.error(`Error sending message to ${chatId}`, error);
      throw error;
    }
  }

  async sendVoice(
    chatId: number,
    audio: Buffer,
    filename: string,
    options?: SendVoiceOptions,
  ): Promise<any> {
    try {
      const response = await this.bot.telegram.sendVoice(
        chatId,
        Input.fromBuffer(audio, filename),
        options,
      );
      this.logger.debug(`Voice sent to ${chatId}`);
      return response;
    } catch (error) {
      this.logger.warn(`Voice send failed for ${chatId}, trying audio message`, error);
      return this.sendAudio(chatId, audio, filename, options);
    }
  }

  async sendAudio(
    chatId: number,
    audio: Buffer,
    filename: string,
    options?: SendVoiceOptions,
  ): Promise<any> {
    try {
      const response = await this.bot.telegram.sendAudio(
        chatId,
        Input.fromBuffer(audio, filename),
        {
          ...options,
          title: 'تلاوت آیه',
          ...(options?.performer ? { performer: options.performer } : {}),
        },
      );
      this.logger.debug(`Audio sent to ${chatId}`);
      return response;
    } catch (error) {
      this.logger.error(`Error sending audio to ${chatId}`, error);
      throw error;
    }
  }

  /**
   * Send message to user with keyboard
   */
  async sendMessageWithKeyboard(chatId: number, text: string, keyboard: any[]): Promise<any> {
    return this.sendMessage(chatId, text, {
      parse_mode: 'Markdown',
      reply_markup: {
        keyboard,
        resize_keyboard: true,
        one_time_keyboard: false,
        is_persistent: true,
      },
    });
  }

  /**
   * Send message with inline buttons
   */
  async sendMessageWithInlineButtons(chatId: number, text: string, buttons: any[]): Promise<any> {
    return this.sendMessage(chatId, text, {
      parse_mode: 'Markdown',
      reply_markup: {
        inline_keyboard: buttons,
      },
    });
  }

  /**
   * Edit message
   */
  async editMessage(
    chatId: number,
    messageId: number,
    text: string,
    options?: SendMessageOptions,
  ): Promise<any> {
    try {
      return await this.bot.telegram.editMessageText(chatId, messageId, undefined, text, options);
    } catch (error) {
      this.logger.error(`Error editing message ${messageId} in chat ${chatId}`, error);
      throw error;
    }
  }

  /**
   * Answer callback query
   */
  async answerCallbackQuery(queryId: string, text?: string, showAlert = false): Promise<void> {
    try {
      await this.bot.telegram.answerCbQuery(
        queryId,
        text,
        showAlert ? { show_alert: true } : undefined,
      );
    } catch (error) {
      this.logger.error('Error answering callback query', error);
      throw error;
    }
  }

  /**
   * Get bot info
   */
  async getBotInfo(): Promise<any> {
    try {
      return await this.bot.telegram.getMe();
    } catch (error) {
      this.logger.error('Error getting bot info', error);
      throw error;
    }
  }
}
