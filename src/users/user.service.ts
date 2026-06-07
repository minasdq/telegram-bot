import { Injectable, Logger } from '@nestjs/common';
import { UserSession, UserLanguage } from './user.interface';

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);
  private users: Map<number, UserSession> = new Map();

  /**
   * Get or create user session
   */
  async getOrCreateUser(chatId: number): Promise<UserSession> {
    const normalizedChatId = Number(chatId);

    if (this.users.has(normalizedChatId)) {
      return this.users.get(normalizedChatId)!;
    }

    const user: UserSession = {
      chatId: normalizedChatId,
      language: UserLanguage.ENGLISH,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.users.set(normalizedChatId, user);
    this.logger.log(`New user created: ${normalizedChatId}`);
    return user;
  }

  /**
   * Update user language preference
   */
  async setUserLanguage(chatId: number, language: UserLanguage): Promise<UserSession> {
    const normalizedChatId = Number(chatId);
    const user = await this.getOrCreateUser(normalizedChatId);
    user.language = language;
    user.updatedAt = new Date();
    this.users.set(normalizedChatId, user);
    this.logger.log(`User ${normalizedChatId} language updated to ${language}`);
    return user;
  }

  /**
   * Get user session
   */
  async getUser(chatId: number): Promise<UserSession | null> {
    return this.users.get(Number(chatId)) || null;
  }

  /**
   * Get all active users
   */
  async getAllUsers(): Promise<UserSession[]> {
    return Array.from(this.users.values());
  }

  /**
   * Get users by language
   */
  async getUsersByLanguage(language: UserLanguage): Promise<UserSession[]> {
    return Array.from(this.users.values()).filter((u) => u.language === language);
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
    this.logger.log(`User ${normalizedChatId} removed`);
  }
}
