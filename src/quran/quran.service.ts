import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { AyahWithTranslation, IstikharaResult, SurahData } from './quran.interface';
import { isMeaningfulDailyAyah, pickRandomGuidanceAyah } from './guidance-ayahs';
import { DEFAULT_RECITER_ID, getReciter, recitationDownloadTargets, ReciterId } from './reciters';

const PERSIAN_TRANSLATION_ID = 135;
const MAKAREM_EDITION = 'fa.makarem';
const UTHMANI_EDITION = 'quran-uthmani';
const ALQURAN_CLOUD_BASE_URL = 'https://api.alquran.cloud/v1';

const AVINY_ISTIKHARA_URL = 'https://www.aviny.com/fa/%D8%A7%D8%B3%D8%AA%D8%AE%D8%A7%D8%B1%D9%87';
const ISTIKHARA_PAGE_MIN = 1;
const ISTIKHARA_PAGE_MAX = 602;

const VERSE_FIELDS = 'text_uthmani,translations';
const TRANSLATION_FIELDS = 'text';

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

  async downloadRecitation(
    surahNumber: number,
    ayahNumber: number,
    reciterId: ReciterId | string = DEFAULT_RECITER_ID,
  ): Promise<{ buffer: Buffer; filename: string; reciterName: string }> {
    const reciter = getReciter(reciterId);
    const targets = recitationDownloadTargets(reciter, surahNumber, ayahNumber);
    let lastError: unknown;

    for (const { url, filename } of targets) {
      try {
        const response = await axios.get<ArrayBuffer>(url, {
          responseType: 'arraybuffer',
          timeout: 20000,
          headers: { 'User-Agent': 'Mozilla/5.0' },
        });

        const buffer = Buffer.from(response.data);
        const minBytes = filename.endsWith('.opus') ? 400 : 1000;
        if (buffer.length < minBytes) {
          throw new Error('Recitation file is too small');
        }

        return {
          buffer,
          filename,
          reciterName: reciter.name,
        };
      } catch (error) {
        lastError = error;
        this.logger.warn(`${reciter.shortName} audio unavailable from ${url}`, error);
      }
    }

    if (reciter.id !== DEFAULT_RECITER_ID) {
      this.logger.warn(
        `Falling back to default reciter for ${surahNumber}:${ayahNumber} after ${reciter.id} failed`,
      );
      return this.downloadRecitation(surahNumber, ayahNumber, DEFAULT_RECITER_ID);
    }

    throw lastError instanceof Error ? lastError : new Error('Recitation unavailable');
  }

  async isValidAyahReference(surahNumber: number, ayahNumber: number): Promise<boolean> {
    try {
      const surah = (await this.getSurahs()).find((item) => item.number === surahNumber);
      return Boolean(surah && ayahNumber >= 1 && ayahNumber <= surah.numberOfAyahs);
    } catch (error) {
      this.logger.warn(`Unable to validate ayah ${surahNumber}:${ayahNumber}`, error);
      return surahNumber >= 1 && surahNumber <= 114 && ayahNumber >= 1;
    }
  }

  /**
   * Format Ayah for display
   */
  formatAyahMessage(ayah: AyahWithTranslation): string {
    const surahName = ayah.ayah.surah.name;
    const ayahNo = toPersianDigits(ayah.ayah.numberInSurah);
    const lines = [
      `<b>📖 ${escapeHtml(surahName)}</b>`,
      `آیه ${ayahNo}`,
      '',
      formatArabicAyahHtml(ayah.ayah.text),
    ];

    if (ayah.translation) {
      lines.push('', escapeHtml(cleanPlainText(ayah.translation.text)));
    }

    return lines.join('\n');
  }

  formatIstikharaMessage(ayah: AyahWithTranslation, result: IstikharaResult): string {
    const surahName = ayah.ayah.surah.name;
    const ayahNo = toPersianDigits(ayah.ayah.numberInSurah);
    const lines = [
      '<b>📿 استخاره</b>',
      '',
      `<b>${escapeHtml(surahName)}</b>`,
      `آیه ${ayahNo}`,
      '',
      formatArabicAyahHtml(ayah.ayah.text),
    ];

    if (ayah.translation) {
      lines.push('', escapeHtml(cleanPlainText(ayah.translation.text)));
    }

    lines.push(
      '',
      `<b>نتیجه استخاره</b>\n${escapeHtml(result.verdict)}`,
      '',
      `<b>نتیجه کلی</b>\n${escapeHtml(result.general)}`,
      '',
      `<b>ازدواج</b>\n${escapeHtml(result.marriage)}`,
      '',
      `<b>معامله</b>\n${escapeHtml(result.transaction)}`,
    );

    return lines.join('\n');
  }
}

function formatArabicAyahHtml(text: string): string {
  const plain = text.replace(/<\/?blockquote[^>]*>/gi, '').trim();
  return `<b>${escapeHtml(plain)}</b>`;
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

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function toPersianDigits(value: number): string {
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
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
