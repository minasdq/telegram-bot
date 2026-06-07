import { Logger, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { TelegramCoreModule } from './telegram-core.module';
import { TelegramListener } from './telegram.listener';
import { UsersModule } from '../users/users.module';
import { QueueModule } from '../queue/queue.module';
import { TelegramService } from './telegram.service';

@Module({
  imports: [TelegramCoreModule, UsersModule, QueueModule],
  providers: [TelegramListener],
  exports: [TelegramCoreModule, TelegramListener],
})
export class TelegramModule implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelegramModule.name);

  constructor(
    private readonly telegramService: TelegramService,
    private readonly telegramListener: TelegramListener,
  ) {}

  onModuleInit() {
    const bot = this.telegramService.getBot();
    this.telegramListener.registerHandlers(bot);
    void bot.launch().then(() => this.logger.log('Telegram bot started polling'));
  }

  async onModuleDestroy() {
    try {
      await this.telegramService.getBot().stop('NestJS shutdown');
      this.logger.log('Telegram bot stopped');
    } catch {
      // Bot may not have finished launching before shutdown
    }
  }
}
