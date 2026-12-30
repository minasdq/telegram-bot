import { ReciterId } from '../quran/reciters';

export interface UserSession {
  chatId: number;
  firstName?: string;
  username?: string;
  lastAyahId?: string;
  reciterId: ReciterId;
  dailyAyahEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserAyahRequest {
  chatId: number;
  messageId: number;
}

export interface TelegramUserProfile {
  firstName?: string;
  username?: string;
}

export interface GetOrCreateUserResult {
  user: UserSession;
  isNew: boolean;
}

export type UserPreferencesPatch = Partial<
  Pick<UserSession, 'lastAyahId' | 'reciterId' | 'dailyAyahEnabled' | 'firstName' | 'username'>
>;
