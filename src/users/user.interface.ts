export interface UserSession {
  chatId: number;
  lastAyahId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserAyahRequest {
  chatId: number;
  messageId: number;
}
