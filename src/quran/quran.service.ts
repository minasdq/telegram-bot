import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { AyahWithTranslation, IstikharaResult, SurahData } from './quran.interface';
import { UserLanguage } from '../users/user.interface';

const TRANSLATION_MAP = {
  [UserLanguage.FARSI]: 135,
  [UserLanguage.ENGLISH]: 85,
};

const AVINY_ISTIKHARA_URL = 'https://www.aviny.com/fa/%D8%A7%D8%B3%D8%AA%D8%AE%D8%A7%D8%B1%D9%87';
const ISTIKHARA_PAGE_MIN = 1;
const ISTIKHARA_PAGE_MAX = 602;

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
   * Real Quran istikhara: a random right-hand page, then that page's traditional result.
   */
  async getIstikhara(
    language: UserLanguage = UserLanguage.FARSI,
  ): Promise<{ ayah: AyahWithTranslation; result: IstikharaResult }> {
    let lastError: unknown;

    for (let attempt = 0; attempt < 4; attempt++) {
      const page = randomIstikharaPage();

      try {
        const result = await this.fetchIstikharaPage(page);
        if (!result) {
          continue;
        }

        const ayah = await this.getFirstAyahOnPage(page, language);
        return { ayah, result };
      } catch (error) {
        lastError = error;
        this.logger.warn(`Istikhara attempt failed for page ${page}`, error);
      }
    }

    this.logger.error('Istikhara unavailable after retries', lastError);
    throw lastError instanceof Error ? lastError : new Error('Istikhara unavailable');
  }

  private async fetchIstikharaPage(page: number): Promise<IstikharaResult | null> {
    const response = await axios.get<string>(`${AVINY_ISTIKHARA_URL}/${page}`, {
      timeout: 15000,
      responseType: 'text',
      headers: {
        'User-Agent': 'Mozilla/5.0',
        Accept: 'text/html',
      },
    });

    return parseIstikharaHtml(response.data, page);
  }

  private async getFirstAyahOnPage(
    page: number,
    language: UserLanguage,
  ): Promise<AyahWithTranslation> {
    const translationId = TRANSLATION_MAP[language] || TRANSLATION_MAP[UserLanguage.ENGLISH];
    const response = await this.axiosInstance.get<{ verses: any[] }>(
      `/verses/by_page/${page}?translations=${translationId}&fields=${VERSE_FIELDS}&translation_fields=${TRANSLATION_FIELDS}`,
    );

    const ayahData = [...(response.data.verses || [])].sort((a, b) => a.id - b.id)[0];
    if (!ayahData?.verse_key) {
      throw new Error(`No verse found on page ${page}`);
    }

    const surahNumber = parseInt(ayahData.verse_key.split(':')[0], 10);
    const surah = (await this.getSurahs()).find((item) => item.number === surahNumber);
    return this.mapVerseToAyah(ayahData, surahNumber, surah, language);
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
    result: IstikharaResult,
  ): string {
    const header = language === UserLanguage.FARSI ? '📿 *استخاره*' : '📿 *Istikhara*';
    const lines =
      language === UserLanguage.FARSI
        ? [
            `*نتیجه استخاره:* ${escapeMarkdown(result.verdict)}`,
            `*نتیجه کلی:* ${escapeMarkdown(result.general)}`,
            `*نتیجه ازدواج:* ${escapeMarkdown(result.marriage)}`,
            `*نتیجه معامله:* ${escapeMarkdown(result.transaction)}`,
          ]
        : [
            `*Istikhara result:* ${escapeMarkdown(result.verdict)}`,
            `*Overall:* ${escapeMarkdown(result.general)}`,
            `*Marriage:* ${escapeMarkdown(result.marriage)}`,
            `*Transaction:* ${escapeMarkdown(result.transaction)}`,
          ];

    return `${header}\n\n${this.formatAyahMessage(ayah, language)}\n\n${lines.join('\n')}`;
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

function randomIstikharaPage(): number {
  const page =
    Math.floor(Math.random() * (ISTIKHARA_PAGE_MAX - ISTIKHARA_PAGE_MIN + 1)) + ISTIKHARA_PAGE_MIN;
  return page % 2 === 0 ? page - 1 : page;
}

function parseIstikharaHtml(html: string, page: number): IstikharaResult | null {
  const block = html.match(/id="qinfo"[\s\S]*?<div class="qrow d-flex">\s*<button/);
  if (!block) {
    return null;
  }

  const values = [...block[0].matchAll(/class="value">([^<]*)<\/div>/g)].map((match) =>
    cleanPlainText(decodeHtml(match[1])),
  );

  const [surahName, ayahText, verdict, general, marriage, transaction] = values;
  const ayahNumber = Number(ayahText);

  if (!verdict || !general || !marriage || !transaction || !Number.isInteger(ayahNumber)) {
    return null;
  }

  return {
    page,
    surahName: surahName || '',
    ayahNumber,
    verdict,
    general,
    marriage,
    transaction,
  };
}

function decodeHtml(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)));
}
