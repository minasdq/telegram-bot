export interface AyahQueueJob {
  chatId: number;
  type: 'daily' | 'user_requested' | 'istikhara';
  timestamp: number;
}

export interface BroadcastAyahJob {
  ayahId: string;
}
