const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export interface AyahReference {
  surahNumber: number;
  ayahNumber: number;
}

export function toEnglishDigits(text: string): string {
  return text.replace(/[۰-۹٠-٩]/g, (digit) => {
    const persianIndex = PERSIAN_DIGITS.indexOf(digit);
    if (persianIndex >= 0) {
      return String(persianIndex);
    }

    const arabicIndex = ARABIC_DIGITS.indexOf(digit);
    return arabicIndex >= 0 ? String(arabicIndex) : digit;
  });
}

export function parseAyahReference(text: string): AyahReference | null {
  const normalized = toEnglishDigits(text)
    .trim()
    .replace(/[：﹕]/g, ':')
    .replace(/\s+/g, '');

  const match = normalized.match(/^(\d{1,3})[:/\-](\d{1,3})$/);
  if (!match) {
    return null;
  }

  const surahNumber = Number(match[1]);
  const ayahNumber = Number(match[2]);

  if (!Number.isInteger(surahNumber) || !Number.isInteger(ayahNumber)) {
    return null;
  }

  if (surahNumber < 1 || surahNumber > 114 || ayahNumber < 1) {
    return null;
  }

  return { surahNumber, ayahNumber };
}

export function formatAyahId(surahNumber: number, ayahNumber: number): string {
  return `${surahNumber}:${ayahNumber}`;
}

export function parseAyahId(ayahId?: string | null): AyahReference | null {
  if (!ayahId) {
    return null;
  }

  return parseAyahReference(ayahId);
}
