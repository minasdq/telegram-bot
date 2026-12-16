import { UserLanguage } from '../../users/user.interface';

export const MESSAGES = {
  fa: {
    welcome: '🌙 سلام علیکم! به ربات آیه قرآنی خوش آمدید\n\nلطفا زبان خود را انتخاب کنید:',
    languageSelected: '✅ زبان فارسی انتخاب شد!\n\n⏳ صبر کنید، برای شما یک آیه ارسال می‌شود...',
    errorMessage: '❌ مشکلی پیش آمد. لطفا دوباره امتحان کنید.',
    invalidCommand: '❌ فرمان نامعلوم. لطفا از دکمه‌های زیر استفاده کنید.',
    queueAdded: '✅ درخواست شما به صف اضافه شد. لطفا منتظر بمانید...',
    istikharaQueued: '📿 استخاره در حال آماده‌سازی است. لطفا منتظر بمانید...',
    istikharaHeader: '📿 *استخاره*',
    istikharaNote: '_با نیت خود در این آیه تأمل کنید._',
  },
  en: {
    welcome: '🌙 Welcome to Quran Ayah Bot!\n\nPlease select your language:',
    languageSelected: '✅ English selected!\n\n⏳ Waiting for a divine Ayah from Allah...',
    errorMessage: '❌ Something went wrong. Please try again.',
    invalidCommand: '❌ Unknown command. Please use the buttons below.',
    queueAdded: '✅ Your request has been added to the queue. Please wait...',
    istikharaQueued: '📿 Preparing your istikhara. Please wait...',
    istikharaHeader: '📿 *Istikhara*',
    istikharaNote: '_Reflect on this verse with your intention in mind._',
  },
};

export const BUTTONS = {
  fa: {
    farsi: '🇮🇷 فارسی',
    english: '🇬🇧 English',
    anotherAyah: '📖 ارسال آیه دیگر',
    istikhara: '📿 استخاره',
  },
  en: {
    farsi: '🇮🇷 Farsi',
    english: '🇬🇧 English',
    anotherAyah: '📖 Send Another Ayah',
    istikhara: '📿 Istikhara',
  },
};

export function actionKeyboard(language: UserLanguage) {
  const labels = language === UserLanguage.FARSI ? BUTTONS.fa : BUTTONS.en;

  return {
    inline_keyboard: [
      [
        {
          text: labels.anotherAyah,
          callback_data: `send_another_ayah:${language}`,
        },
        {
          text: labels.istikhara,
          callback_data: `istikhara:${language}`,
        },
      ],
    ],
  };
}
