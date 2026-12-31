import {
  Logger,
  Module,
  OnApplicationBootstrap,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { TelegramCoreModule } from './telegram-core.module';
import { TelegramListener } from './telegram.listener';
import { UsersModule } from '../users/users.module';
import { QueueModule } from '../queue/queue.module';
import { QuranModule } from '../quran/quran.module';
import { TelegramService } from './telegram.service';

@Module({
  imports: [TelegramCoreModule, UsersModule, QueueModule, QuranModule],
  providers: [TelegramListener],
  exports: [TelegramCoreModule, TelegramListener],
})
export class TelegramModule implements OnModuleInit, OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(TelegramModule.name);

  constructor(
    private readonly telegramService: TelegramService,
    private readonly telegramListener: TelegramListener,
  ) {}

  onModuleInit() {
    const bot = this.telegramService.getBot();
    this.telegramListener.registerHandlers(bot);
  }

  onApplicationBootstrap() {
    const bot = this.telegramService.getBot();
    void this.launchWithRetry(bot).catch((error) => {
      this.logger.error('Fatal: Telegram bot failed to start', error);
      process.exit(1);
    });
  }

  private async launchWithRetry(bot: ReturnType<TelegramService['getBot']>, attempts = 5) {
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        this.logger.log(`Starting Telegram polling (attempt ${attempt}/${attempts})`);
        await bot.launch();
        this.logger.log('Telegram bot polling stopped');
        return;
      } catch (error) {
        this.logger.error(
          `Failed to start Telegram polling (attempt ${attempt}/${attempts})`,
          error,
        );
        if (attempt === attempts) {
          throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
      }
    }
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
