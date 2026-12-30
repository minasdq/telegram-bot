import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { AyahWithTranslation, IstikharaResult, SurahData } from './quran.interface';
import { isMeaningfulDailyAyah, pickRandomGuidanceAyah } from './guidance-ayahs';

const PERSIAN_TRANSLATION_ID = 135;
const MAKAREM_EDITION = 'fa.makarem';
const UTHMANI_EDITION = 'quran-uthmani';
const ALQURAN_CLOUD_BASE_URL = 'https://api.alquran.cloud/v1';

const AVINY_ISTIKHARA_URL = 'https://www.aviny.com/fa/%D8%A7%D8%B3%D8%AA%D8%AE%D8%A7%D8%B1%D9%87';
const ISTIKHARA_PAGE_MIN = 1;
const ISTIKHARA_PAGE_MAX = 602;

const VERSE_FIELDS = 'text_uthmani,translations';
const TRANSLATION_FIELDS = 'text';
const MINSHAWI_AUDIO_SOURCES = [
  'https://everyayah.com/data/Minshawy_Murattal_128kbps',
  'https://verses.quran.com/Minshawi/Murattal/mp3',
];

@Injectable()
export class QuranService {
  private readonly logger = new Logger(QuranService.name);
  private readonly axiosInstance: AxiosInstance;
  private readonly makaremClient: AxiosInstance;
  private surahCache: SurahData[] = [];

  constructor(private configService: ConfigService) {
    this.axiosInstance = axios.create({
      baseURL: this.configService.get('quranApi.baseUrl'),
      timeout: 10000,
    });
    this.makaremClient = axios.create({
      baseURL: ALQURAN_CLOUD_BASE_URL,
      timeout: 12000,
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
   * Get a random guidance Ayah with a fluent Persian translation
   */
  async getRandomAyah(): Promise<AyahWithTranslation> {
    let lastError: unknown;

    for (let attempt = 0; attempt < 8; attempt++) {
      const { surahNumber, ayahNumber } = pickRandomGuidanceAyah();

      try {
        const ayah = await this.getAyahByReference(surahNumber, ayahNumber);
        if (isMeaningfulDailyAyah(ayah.ayah.text, ayah.translation?.text)) {
          return ayah;
        }
      } catch (error) {
        lastError = error;
        this.logger.warn(`Failed to fetch guidance ayah ${surahNumber}:${ayahNumber}`, error);
      }
    }

    this.logger.error('Unable to fetch a meaningful Ayah after retries', lastError);
    throw lastError instanceof Error ? lastError : new Error('No meaningful Ayah found');
  }

  /**
   * Get specific Ayah by reference (Surah:Ayah)
   */
  async getAyahByReference(surahNumber: number, ayahNumber: number): Promise<AyahWithTranslation> {
    try {
      return await this.fetchMakaremAyah(surahNumber, ayahNumber);
    } catch (error) {
      this.logger.warn(
        `Makarem translation unavailable for ${surahNumber}:${ayahNumber}, falling back`,
        error,
      );
      return this.fetchFallbackAyah(surahNumber, ayahNumber);
    }
  }

  private async fetchMakaremAyah(
    surahNumber: number,
    ayahNumber: number,
  ): Promise<AyahWithTranslation> {
    const response = await this.makaremClient.get<{
      data: Array<{
        number: number;
        text: string;
        numberInSurah: number;
        surah: { number: number; name: string; englishName: string };
        edition: { identifier: string };
      }>;
    }>(`/ayah/${surahNumber}:${ayahNumber}/editions/${UTHMANI_EDITION},${MAKAREM_EDITION}`);

    const editions = response.data.data || [];
    const arabic = editions.find((item) => item.edition.identifier === UTHMANI_EDITION);
    const persian = editions.find((item) => item.edition.identifier === MAKAREM_EDITION);

    if (!arabic?.text) {
      throw new Error('Ayah not found');
    }

    return {
      ayah: {
        id: arabic.number,
        numberInSurah: arabic.numberInSurah,
        surah: {
          number: arabic.surah.number,
          name: arabic.surah.name,
          englishName: arabic.surah.englishName,
        },
        text: arabic.text.replace(/^\uFEFF/, ''),
      },
      translation: persian?.text
        ? {
            text: cleanPlainText(persian.text),
            language: 'fa',
          }
        : undefined,
    };
  }

  private async fetchFallbackAyah(
    surahNumber: number,
    ayahNumber: number,
  ): Promise<AyahWithTranslation> {
    const response = await this.axiosInstance.get<{ verse: any }>(
      `/verses/by_key/${surahNumber}:${ayahNumber}?translations=${PERSIAN_TRANSLATION_ID}&fields=${VERSE_FIELDS}&translation_fields=${TRANSLATION_FIELDS}`,
    );

    const ayahData = response.data.verse;
    if (!ayahData) {
      throw new Error('Ayah not found');
    }

    const surah = (await this.getSurahs()).find((s) => s.number === surahNumber);
    return this.mapVerseToAyah(ayahData, surahNumber, surah);
  }

  private mapVerseToAyah(
    ayahData: any,
    surahNumber: number,
    surah: SurahData | undefined,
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
            text: cleanPlainText(ayahData.translations[0].text),
            language: 'fa',
          }
        : undefined,
    };
  }

  /**
   * Real Quran istikhara: a random right-hand page, then that page's traditional result.
   */
  async getIstikhara(): Promise<{ ayah: AyahWithTranslation; result: IstikharaResult }> {
    let lastError: unknown;

    for (let attempt = 0; attempt < 4; attempt++) {
      const page = randomIstikharaPage();

      try {
        const result = await this.fetchIstikharaPage(page);
        if (!result) {
          continue;
        }

        const ayah = await this.getFirstAyahOnPage(page);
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

  private async getFirstAyahOnPage(page: number): Promise<AyahWithTranslation> {
    try {
      const response = await this.makaremClient.get<{
        data: { ayahs: Array<{ surah: { number: number }; numberInSurah: number }> };
      }>(`/page/${page}/${UTHMANI_EDITION}`);

      const firstAyah = [...(response.data.data.ayahs || [])].sort(
        (a, b) => a.surah.number - b.surah.number || a.numberInSurah - b.numberInSurah,
      )[0];

      if (!firstAyah) {
        throw new Error(`No verse found on page ${page}`);
      }

      return this.getAyahByReference(firstAyah.surah.number, firstAyah.numberInSurah);
    } catch (error) {
      this.logger.warn(`Falling back to Quran.com for page ${page}`, error);
      const response = await this.axiosInstance.get<{ verses: any[] }>(
        `/verses/by_page/${page}?translations=${PERSIAN_TRANSLATION_ID}&fields=${VERSE_FIELDS}&translation_fields=${TRANSLATION_FIELDS}`,
      );

      const ayahData = [...(response.data.verses || [])].sort((a, b) => a.id - b.id)[0];
      if (!ayahData?.verse_key) {
        throw new Error(`No verse found on page ${page}`);
      }

      const surahNumber = parseInt(ayahData.verse_key.split(':')[0], 10);
      const ayahNumber = parseInt(ayahData.verse_key.split(':')[1], 10);
      return this.getAyahByReference(surahNumber, ayahNumber);
    }
  }

  async downloadMinshawiRecitation(
    surahNumber: number,
    ayahNumber: number,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const filename = `${String(surahNumber).padStart(3, '0')}${String(ayahNumber).padStart(3, '0')}.mp3`;
    let lastError: unknown;

    for (const baseUrl of MINSHAWI_AUDIO_SOURCES) {
      try {
        const response = await axios.get<ArrayBuffer>(`${baseUrl}/${filename}`, {
          responseType: 'arraybuffer',
          timeout: 20000,
          headers: { 'User-Agent': 'Mozilla/5.0' },
        });

        const buffer = Buffer.from(response.data);
        if (buffer.length < 1000) {
          throw new Error('Recitation file is too small');
        }

        return { buffer, filename: `minshawi-${filename}` };
      } catch (error) {
        lastError = error;
        this.logger.warn(`Minshawi audio unavailable from ${baseUrl}/${filename}`, error);
      }
    }

    throw lastError instanceof Error ? lastError : new Error('Minshawi recitation unavailable');
  }

  /**
   * Format Ayah for display
   */
  formatAyahMessage(ayah: AyahWithTranslation): string {
    const surahName = ayah.ayah.surah.name;
    const ayahRef = `${surahName} ${ayah.ayah.surah.number}:${ayah.ayah.numberInSurah}`;

    let message = `📖 *${escapeMarkdown(ayahRef)}*\n\n`;
    message += `${escapeMarkdown(ayah.ayah.text)}\n\n`;

    if (ayah.translation) {
      message += `_${escapeMarkdown(cleanPlainText(ayah.translation.text))}_`;
    }

    return message;
  }

  formatIstikharaMessage(ayah: AyahWithTranslation, result: IstikharaResult): string {
    const header = '📿 *استخاره*';
    const surahName = ayah.ayah.surah.name;
    const ayahRef = `${surahName} ${ayah.ayah.surah.number}:${ayah.ayah.numberInSurah}`;
    const ayahSection = [
      `*${escapeMarkdown(ayahRef)}*`,
      '',
      escapeMarkdown(ayah.ayah.text),
      ...(ayah.translation
        ? ['', `_${escapeMarkdown(cleanPlainText(ayah.translation.text))}_`]
        : []),
    ].join('\n');
    const lines = [
      `*نتیجه استخاره:* ${escapeMarkdown(result.verdict)}`,
      `*نتیجه کلی:* ${escapeMarkdown(result.general)}`,
      `*نتیجه ازدواج:* ${escapeMarkdown(result.marriage)}`,
      `*نتیجه معامله:* ${escapeMarkdown(result.transaction)}`,
    ];

    return `${header}\n\n${ayahSection}\n\n${lines.join('\n')}`;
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
