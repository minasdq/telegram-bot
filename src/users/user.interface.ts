export enum UserLanguage {
  FARSI = 'fa',
  ENGLISH = 'en',
}

export interface UserSession {
  chatId: number;
  language: UserLanguage;
  lastAyahId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserAyahRequest {
  chatId: number;
  messageId: number;
}
