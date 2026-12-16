import { UserLanguage } from '../../users/user.interface';

export const MESSAGES = {
  fa: {
    welcome: '🌙 سلام علیکم! به ربات آیه قرآنی خوش آمدید\n\nلطفا زبان خود را انتخاب کنید:',
    languageSelected: '✅ زبان فارسی انتخاب شد.',
    menuReady: 'از منوی پایین یکی را انتخاب کنید:',
    chooseLanguage: '🌐 زبان را انتخاب کنید:',
    errorMessage: '❌ مشکلی پیش آمد. لطفا دوباره امتحان کنید.',
    invalidCommand: '❌ فرمان نامعلوم. لطفا از منوی پایین استفاده کنید.',
    queueAdded: '✅ آیه در حال آماده‌سازی است. لطفا منتظر بمانید...',
    istikharaQueued: '📿 استخاره در حال آماده‌سازی است. لطفا منتظر بمانید...',
  },
  en: {
    welcome: '🌙 Welcome to Quran Ayah Bot!\n\nPlease select your language:',
    languageSelected: '✅ English selected.',
    menuReady: 'Choose an option from the menu below:',
    chooseLanguage: '🌐 Choose your language:',
    errorMessage: '❌ Something went wrong. Please try again.',
    invalidCommand: '❌ Unknown command. Please use the menu below.',
    queueAdded: '✅ Preparing an ayah. Please wait...',
    istikharaQueued: '📿 Preparing your istikhara. Please wait...',
  },
};

export const BUTTONS = {
  fa: {
    farsi: '🇮🇷 فارسی',
    english: '🇬🇧 English',
    newAyah: '📖 آیه جدید',
    istikhara: '📿 استخاره',
    changeLanguage: '🌐 تغییر زبان',
  },
  en: {
    farsi: '🇮🇷 Farsi',
    english: '🇬🇧 English',
    newAyah: '📖 New Ayah',
    istikhara: '📿 Istikhara',
    changeLanguage: '🌐 Change Language',
  },
};

export type MenuAction = 'ayah' | 'istikhara' | 'language';

export function matchMenuAction(
  text: string,
): { action: MenuAction; language: UserLanguage } | null {
  const normalized = text.trim();

  if (normalized === BUTTONS.fa.newAyah || normalized === 'آیه جدید' || normalized === 'ایه جدید') {
    return { action: 'ayah', language: UserLanguage.FARSI };
  }

  if (normalized === BUTTONS.en.newAyah || normalized.toLowerCase() === 'new ayah') {
    return { action: 'ayah', language: UserLanguage.ENGLISH };
  }

  if (normalized === BUTTONS.fa.istikhara || normalized === 'استخاره') {
    return { action: 'istikhara', language: UserLanguage.FARSI };
  }

  if (normalized === BUTTONS.en.istikhara || normalized.toLowerCase() === 'istikhara') {
    return { action: 'istikhara', language: UserLanguage.ENGLISH };
  }

  if (normalized === BUTTONS.fa.changeLanguage || normalized === 'تغییر زبان') {
    return { action: 'language', language: UserLanguage.FARSI };
  }

  if (normalized === BUTTONS.en.changeLanguage || normalized.toLowerCase() === 'change language') {
    return { action: 'language', language: UserLanguage.ENGLISH };
  }

  return null;
}

export function mainMenuKeyboard(language: UserLanguage) {
  const labels = language === UserLanguage.FARSI ? BUTTONS.fa : BUTTONS.en;

  return {
    keyboard: [
      [{ text: labels.newAyah }, { text: labels.istikhara }, { text: labels.changeLanguage }],
    ],
    resize_keyboard: true,
    one_time_keyboard: false,
    is_persistent: true,
  };
}

export function languageInlineKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: BUTTONS.fa.farsi, callback_data: 'lang_fa' },
        { text: BUTTONS.en.english, callback_data: 'lang_en' },
      ],
    ],
  };
}
