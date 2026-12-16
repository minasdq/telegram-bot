export interface QuranAyah {
  id: number;
  numberInSurah: number;
  surah: {
    number: number;
    name: string;
    englishName: string;
  };
  text: string;
  translation?: {
    text: string;
    languageId: number;
  };
}

export interface AyahWithTranslation {
  ayah: QuranAyah;
  translation?: {
    text: string;
    language: string;
  };
}

export interface SurahData {
  number: number;
  name: string;
  englishName: string;
  numberOfAyahs: number;
}

export interface IstikharaResult {
  page: number;
  surahName: string;
  ayahNumber: number;
  verdict: string;
  general: string;
  marriage: string;
  transaction: string;
}

export interface QuranApiResponse<T> {
  code: number;
  status: string;
  data: T;
}
