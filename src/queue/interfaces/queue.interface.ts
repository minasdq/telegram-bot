import { UserLanguage } from '../../users/user.interface';

export interface AyahQueueJob {
  chatId: number;
  language: UserLanguage;
  type: 'daily' | 'user_requested';
  timestamp: number;
}

export interface BroadcastAyahJob {
  ayahId: string;
  language: UserLanguage;
}
