export type AyahJobType = 'daily' | 'user_requested' | 'istikhara' | 'specific' | 'repeat';

export interface AyahQueueJob {
  chatId: number;
  type: AyahJobType;
  timestamp: number;
  surahNumber?: number;
  ayahNumber?: number;
}

export interface BroadcastAyahJob {
  ayahId: string;
}
