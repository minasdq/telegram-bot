import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, RedisClientType } from 'redis';
import { DEFAULT_RECITER_ID, getReciter } from '../quran/reciters';
import {
  GetOrCreateUserResult,
  TelegramUserProfile,
  UserPreferencesPatch,
  UserSession,
} from './user.interface';

const USERS_SET_KEY = 'ayah-bot:users';
const userKey = (chatId: number) => `ayah-bot:user:${chatId}`;

@Injectable()
export class UserService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(UserService.name);
  private users: Map<number, UserSession> = new Map();
  private redis: RedisClientType | null = null;

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    await this.connectRedis();
    await this.loadUsersFromRedis();
  }

  async onModuleDestroy() {
    if (this.redis?.isOpen) {
      await this.redis.quit();
    }
  }

  /**
   * Get or create user session
   */
  async getOrCreateUser(
    chatId: number,
    profile: TelegramUserProfile = {},
  ): Promise<GetOrCreateUserResult> {
    const normalizedChatId = Number(chatId);
    const existing = this.users.get(normalizedChatId);

    if (existing) {
      existing.updatedAt = new Date();
      if (profile.firstName) {
        existing.firstName = profile.firstName;
      }
      if (profile.username) {
        existing.username = profile.username;
      }
      await this.persistUser(existing);
      return { user: existing, isNew: false };
    }

    const user: UserSession = {
      chatId: normalizedChatId,
      firstName: profile.firstName,
      username: profile.username,
      reciterId: DEFAULT_RECITER_ID,
      dailyAyahEnabled: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.users.set(normalizedChatId, user);
    await this.persistUser(user);
    this.logger.log(`New user created: ${normalizedChatId}`);
    return { user, isNew: true };
  }

  /**
   * Get user session
   */
  async getUser(chatId: number): Promise<UserSession | null> {
    return this.users.get(Number(chatId)) || null;
  }

  async updateUser(chatId: number, patch: UserPreferencesPatch): Promise<UserSession> {
    const { user } = await this.getOrCreateUser(chatId, {
      firstName: patch.firstName,
      username: patch.username,
    });

    if (patch.lastAyahId !== undefined) {
      user.lastAyahId = patch.lastAyahId;
    }
    if (patch.reciterId !== undefined) {
      user.reciterId = getReciter(patch.reciterId).id;
    }
    if (patch.dailyAyahEnabled !== undefined) {
      user.dailyAyahEnabled = patch.dailyAyahEnabled;
    }

    user.updatedAt = new Date();
    await this.persistUser(user);
    return user;
  }

  /**
   * Get all active users
   */
  async getAllUsers(): Promise<UserSession[]> {
    return Array.from(this.users.values());
  }

  async getDailyAyahUsers(): Promise<UserSession[]> {
    const users = await this.getAllUsers();
    return users.filter((user) => user.dailyAyahEnabled);
  }

  async getUserCount(): Promise<number> {
    return this.users.size;
  }

  /**
   * Check if user exists
   */
  async userExists(chatId: number): Promise<boolean> {
    return this.users.has(Number(chatId));
  }

  /**
   * Remove user
   */
  async removeUser(chatId: number): Promise<void> {
    const normalizedChatId = Number(chatId);
    this.users.delete(normalizedChatId);
    if (this.redis?.isOpen) {
      await this.redis.sRem(USERS_SET_KEY, String(normalizedChatId));
      await this.redis.del(userKey(normalizedChatId));
    }
    this.logger.log(`User ${normalizedChatId} removed`);
  }

  private async connectRedis() {
    const host = this.configService.get<string>('redis.host', 'localhost');
    const port = this.configService.get<number>('redis.port', 6379);
    const db = this.configService.get<number>('redis.db', 0);
    const username = this.configService.get<string>('redis.username');
    const password = this.configService.get<string>('redis.password');

    try {
      this.redis = createClient({
        socket: { host, port },
        username,
        password,
        database: db,
      });
      this.redis.on('error', (error) => this.logger.error('Redis user store error', error));
      await this.redis.connect();
      this.logger.log('Redis user store connected');
    } catch (error) {
      this.redis = null;
      this.logger.error('Redis user store unavailable; using in-memory users only', error);
    }
  }

  private async loadUsersFromRedis() {
    if (!this.redis?.isOpen) {
      return;
    }

    const chatIds = await this.redis.sMembers(USERS_SET_KEY);
    for (const chatId of chatIds) {
      const raw = await this.redis.hGetAll(userKey(Number(chatId)));
      if (!raw?.chatId) {
        continue;
      }

      this.users.set(Number(raw.chatId), {
        chatId: Number(raw.chatId),
        firstName: raw.firstName || undefined,
        username: raw.username || undefined,
        lastAyahId: raw.lastAyahId || undefined,
        reciterId: getReciter(raw.reciterId).id,
        dailyAyahEnabled: raw.dailyAyahEnabled !== '0',
        createdAt: raw.createdAt ? new Date(raw.createdAt) : new Date(),
        updatedAt: raw.updatedAt ? new Date(raw.updatedAt) : new Date(),
      });
    }

    this.logger.log(`Loaded ${this.users.size} users from Redis`);
  }

  private async persistUser(user: UserSession) {
    if (!this.redis?.isOpen) {
      return;
    }

    await this.redis.sAdd(USERS_SET_KEY, String(user.chatId));
    await this.redis.hSet(userKey(user.chatId), {
      chatId: String(user.chatId),
      firstName: user.firstName || '',
      username: user.username || '',
      lastAyahId: user.lastAyahId || '',
      reciterId: user.reciterId || DEFAULT_RECITER_ID,
      dailyAyahEnabled: user.dailyAyahEnabled ? '1' : '0',
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    });
  }
}
