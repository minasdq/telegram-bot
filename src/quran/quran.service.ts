import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { AyahWithTranslation, SurahData } from './quran.interface';
import { UserLanguage } from '../users/user.interface';

const TRANSLATION_MAP = {
  [UserLanguage.FARSI]: 135,
  [UserLanguage.ENGLISH]: 85,
};

const TAFSIR_EDITION = {
  [UserLanguage.FARSI]: 'persian-mokhtasar',
  [UserLanguage.ENGLISH]: 'en-tafsir-al-mukhtasar',
};

const TAFSIR_BASE_URL = 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@v1.2.3/tafsir';

const VERSE_FIELDS = 'text_uthmani,translations';
const TRANSLATION_FIELDS = 'text';

@Injectable()
export class QuranService {
  private readonly logger = new Logger(QuranService.name);
  private readonly axiosInstance: AxiosInstance;
  private surahCache: SurahData[] = [];

  constructor(private configService: ConfigService) {
    this.axiosInstance = axios.create({
      baseURL: this.configService.get('quranApi.baseUrl'),
      timeout: 10000,
    });
  }

  /**
   * Get all Surahs (chapters) from Quran
   */
  async getSurahs(): Promise<SurahData[]> {
    try {
      if (this.surahCache.length > 0) {
        return this.surahCache;
      }

      const response = await this.axiosInstance.get<{ chapters: any[] }>('/chapters');
      const chapters = response.data.chapters;

      if (!chapters?.length) {
        throw new Error('Failed to fetch Surahs');
      }

      this.surahCache = chapters.map((surah) => ({
        number: surah.id,
        name: surah.name_arabic,
        englishName: surah.name_simple,
        numberOfAyahs: surah.verses_count,
      }));
      return this.surahCache;
    } catch (error) {
      this.logger.error('Error fetching Surahs', error);
      throw error;
    }
  }

  /**
   * Get random Ayah with translation
   */
  async getRandomAyah(language: UserLanguage = UserLanguage.ENGLISH): Promise<AyahWithTranslation> {
    try {
      const surahs = await this.getSurahs();
      const translationId = TRANSLATION_MAP[language] || TRANSLATION_MAP[UserLanguage.ENGLISH];

      const response = await this.axiosInstance.get<{ verse: any }>(
        `/verses/random?translations=${translationId}&fields=${VERSE_FIELDS}&translation_fields=${TRANSLATION_FIELDS}`,
      );

      const ayahData = response.data.verse;
      if (!ayahData) {
        throw new Error('No Ayahs found');
      }

      const surahNumber = parseInt(ayahData.verse_key.split(':')[0], 10);
      const surah = surahs.find((s) => s.number === surahNumber);

      return this.mapVerseToAyah(ayahData, surahNumber, surah, language);
    } catch (error) {
      this.logger.error('Error fetching random Ayah', error);
      throw error;
    }
  }

  /**
   * Get specific Ayah by reference (Surah:Ayah)
   */
  async getAyahByReference(
    surahNumber: number,
    ayahNumber: number,
    language: UserLanguage,
  ): Promise<AyahWithTranslation> {
    try {
      const translationId = TRANSLATION_MAP[language] || TRANSLATION_MAP[UserLanguage.ENGLISH];

      const response = await this.axiosInstance.get<{ verse: any }>(
        `/verses/by_key/${surahNumber}:${ayahNumber}?translations=${translationId}&fields=${VERSE_FIELDS}&translation_fields=${TRANSLATION_FIELDS}`,
      );

      const ayahData = response.data.verse;
      if (!ayahData) {
        throw new Error('Ayah not found');
      }

      const surah = (await this.getSurahs()).find((s) => s.number === surahNumber);
      return this.mapVerseToAyah(ayahData, surahNumber, surah, language);
    } catch (error) {
      this.logger.error('Error fetching Ayah by reference', error);
      throw error;
    }
  }

  private mapVerseToAyah(
    ayahData: any,
    surahNumber: number,
    surah: SurahData | undefined,
    language: UserLanguage,
  ): AyahWithTranslation {
    return {
      ayah: {
        id: ayahData.id,
        numberInSurah: ayahData.verse_number,
        surah: {
          number: surahNumber,
          name: surah?.name || '',
          englishName: surah?.englishName || '',
        },
        text: ayahData.text_uthmani,
      },
      translation: ayahData.translations?.[0]
        ? {
            text: ayahData.translations[0].text,
            language: language,
          }
        : undefined,
    };
  }

  /**
   * Concise tafsir in the requested language. Returns null when that verse has no text.
   */
  async getTafsir(
    surahNumber: number,
    ayahNumber: number,
    language: UserLanguage,
  ): Promise<string | null> {
    const edition = TAFSIR_EDITION[language] || TAFSIR_EDITION[UserLanguage.ENGLISH];

    try {
      const response = await axios.get<{ text?: string }>(
        `${TAFSIR_BASE_URL}/${edition}/${surahNumber}/${ayahNumber}.json`,
        { timeout: 10000 },
      );
      const text = cleanPlainText(response.data?.text || '');
      return text || null;
    } catch (error) {
      this.logger.warn(`Tafsir unavailable for ${surahNumber}:${ayahNumber} (${language})`, error);
      return null;
    }
  }

  /**
   * Format Ayah for display
   */
  formatAyahMessage(ayah: AyahWithTranslation, language: UserLanguage): string {
    const surahName =
      language === UserLanguage.FARSI ? ayah.ayah.surah.name : ayah.ayah.surah.englishName;
    const ayahRef = `${surahName} ${ayah.ayah.surah.number}:${ayah.ayah.numberInSurah}`;

    let message = `📖 *${escapeMarkdown(ayahRef)}*\n\n`;
    message += `${escapeMarkdown(ayah.ayah.text)}\n\n`;

    if (ayah.translation) {
      message += `_${escapeMarkdown(cleanPlainText(ayah.translation.text))}_`;
    }

    return message;
  }

  formatIstikharaMessage(
    ayah: AyahWithTranslation,
    language: UserLanguage,
    tafsir: string | null,
  ): string {
    const header = language === UserLanguage.FARSI ? '📿 *استخاره*' : '📿 *Istikhara*';
    const label = language === UserLanguage.FARSI ? 'تعبیر' : 'Interpretation';
    const missing =
      language === UserLanguage.FARSI
        ? '_تعبیر این آیه الان در دسترس نیست._'
        : '_An interpretation for this verse is not available right now._';
    const interpretation = tafsir ? escapeMarkdown(clipText(tafsir, 1800)) : missing;

    return `${header}\n\n${this.formatAyahMessage(ayah, language)}\n\n*${label}*\n${interpretation}`;
  }
}

function cleanPlainText(text: string): string {
  return text
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeMarkdown(text: string): string {
  return text.replace(/([_*`\[])/g, '\\$1');
}

function clipText(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }

  const slice = text.slice(0, maxLength);
  const sentenceEnd = Math.max(slice.lastIndexOf('.'), slice.lastIndexOf('۔'));
  const clipped = sentenceEnd > 400 ? slice.slice(0, sentenceEnd + 1) : slice.trimEnd();
  return `${clipped}…`;
}
