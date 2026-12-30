export interface UserSession {
  chatId: number;
  firstName?: string;
  username?: string;
  lastAyahId?: string;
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
