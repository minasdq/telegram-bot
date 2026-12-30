export type ReciterId = 'minshawi' | 'abdulbasit' | 'shakeri' | 'parhizgar';

export interface Reciter {
  id: ReciterId;
  name: string;
  shortName: string;
  sources: string[];
  buildUrls?: (surahNumber: number, ayahNumber: number) => string[];
}

export const DEFAULT_RECITER_ID: ReciterId = 'minshawi';

export const RECITERS: Reciter[] = [
  {
    id: 'minshawi',
    name: 'محمد صدیق المنشاوی',
    shortName: 'المنشاوی',
    sources: [
      'https://everyayah.com/data/Minshawy_Murattal_128kbps',
      'https://verses.quran.com/Minshawi/Murattal/mp3',
    ],
  },
  {
    id: 'shakeri',
    name: 'حامد شاکری',
    shortName: 'شاکری',
    sources: [],
    buildUrls: (surahNumber, ayahNumber) => {
      const surah = String(surahNumber).padStart(3, '0');
      const ayah = String(ayahNumber).padStart(3, '0');
      return [`https://cdn.mualim.app/hamed-shaker-najad-murattal/${surah}/${surah}${ayah}.opus`];
    },
  },
  {
    id: 'parhizgar',
    name: 'شهریار پرهیزکار',
    shortName: 'پرهیزکار',
    sources: ['https://everyayah.com/data/Parhizgar_48kbps'],
  },
  {
    id: 'abdulbasit',
    name: 'عبدالباسط عبدالصمد',
    shortName: 'عبدالباسط',
    sources: ['https://everyayah.com/data/Abdul_Basit_Murattal_192kbps'],
  },
];

const RECITER_MAP = new Map(RECITERS.map((reciter) => [reciter.id, reciter]));

export function isReciterId(value: string | undefined | null): value is ReciterId {
  return Boolean(value && RECITER_MAP.has(value as ReciterId));
}

export function getReciter(id?: string | null): Reciter {
  if (isReciterId(id)) {
    return RECITER_MAP.get(id)!;
  }

  return RECITER_MAP.get(DEFAULT_RECITER_ID)!;
}

export function recitationFilename(surahNumber: number, ayahNumber: number): string {
  return `${String(surahNumber).padStart(3, '0')}${String(ayahNumber).padStart(3, '0')}.mp3`;
}

export function recitationDownloadTargets(
  reciter: Reciter,
  surahNumber: number,
  ayahNumber: number,
): Array<{ url: string; filename: string }> {
  const targets = reciter.buildUrls
    ? reciter.buildUrls(surahNumber, ayahNumber).map((url) => ({
        url,
        filename: `${reciter.id}-${url.split('/').pop()!}`,
      }))
    : reciter.sources.map((baseUrl) => {
        const file = recitationFilename(surahNumber, ayahNumber);
        return {
          url: `${baseUrl}/${file}`,
          filename: `${reciter.id}-${file}`,
        };
      });

  if (targets.length === 0) {
    throw new Error(`Reciter "${reciter.id}" has no audio sources configured`);
  }

  return targets;
}
