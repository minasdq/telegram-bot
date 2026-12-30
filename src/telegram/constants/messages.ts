import { RECITERS } from '../../quran/reciters';

const RTL = '\u202B';
const PDF = '\u202C';

function istikharaPreparationMessage(): string {
  return (
    RTL +
    [
      'آداب استخاره',
      '',
      '<b>سوره اخلاص (سه مرتبه):</b>',
      'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
      '﴿ قُلْ هُوَ اللَّهُ أَحَدٌ ۞ اللَّهُ الصَّمَدُ ۞ لَمْ يَلِدْ وَلَمْ يُولَدْ ۞ وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ ﴾',
      '',
      '<b>صلوات (سه مرتبه):</b>',
      'اللّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ وَآلِ مُحَمَّدٍ',
      '',
      '<b>دعای مخصوص استخاره:</b>',
      'اللّٰهُمَّ إِنِّی تَفَأَّلْتُ بِکِتابِکَ، وَتَوَکَّلْتُ عَلَیْکَ، فَأَرِنِی مِنْ کِتابِکَ مَا هُوَ مَکْتُومٌ مِنْ سِرِّکَ الْمَکْنُونِ فِی غَیْبِکَ.',
    ].join('\n') +
    PDF
  );
}

export const MESSAGES = {
  fa: {
    welcome:
      '🌙 سلام، خوش اومدی به جمع ما!\n\nاینجا قراره با آیات زیبای قرآن، لحظه‌هامون رو نورانی‌تر کنیم. ✨',
    errorMessage: '❌ مشکلی پیش آمد. لطفا دوباره امتحان کنید.',
    invalidCommand: '❌ فرمان نامعلوم. لطفا از دکمه‌های منو استفاده کنید.',
    reciterPrompt:
      '🎙 یکی از قاریان را انتخاب کنید.\nاز این به بعد آیات با تلاوت همان قاری پخش می‌شود.',
    reciterSampleCaption: (name: string) => `🎧 نمونه تلاوت ${name}`,
    reciterSelected: (name: string) =>
      `✅ قاری شما شد: ${name}\nاز این به بعد آیه جدید، آیه روزانه و استخاره با همین تلاوت پخش می‌شود.`,
    invalidAyahReference: '❌ شماره آیه معتبر نیست. مثلا بفرستید: 2:255',
    noLastAyah: 'هنوز آیه‌ای دریافت نکرده‌اید. اول «آیه جدید» را بزنید.',
    dailyEnabled: '🔔 آیه روزانه روشن شد. هر روز ساعت ۹ صبح یک آیه برایتان می‌آید.',
    dailyDisabled: '🔕 آیه روزانه خاموش شد. هر وقت خواستید از راهنما دوباره روشنش کنید.',
    help: (reciterName: string, dailyEnabled: boolean) =>
      [
        'ℹ️ راهنمای ربات',
        '',
        '📖 آیه جدید: یک آیه با ترجمه و تلاوت',
        '📿 استخاره: استخاره با قرآن',
        '🎙 انتخاب قاری',
        '',
        'کارهای دیگر:',
        '• شماره آیه بفرستید، مثل 2:255 یا ۲:۲۵۵',
        '',
        `قاری فعلی: ${reciterName}`,
        `آیه روزانه: ${dailyEnabled ? 'روشن' : 'خاموش'}`,
      ].join('\n'),

    istikharaPreparation: istikharaPreparationMessage(),
  },
};

export const BUTTONS = {
  newAyah: '📖 آیه جدید',
  istikhara: '📿 استخاره',
  selectReciter: '🎙 انتخاب قاری',
  help: 'ℹ️ راهنما',
  confirmIstikhara: 'نیت کردم!',
  repeatLastAyah: '🔁 تکرار آخرین آیه',
  disableDaily: '🔕 قطع آیه روزانه',
  enableDaily: '🔔 وصل آیه روزانه',
};

export type MenuAction = 'ayah' | 'istikhara' | 'reciter' | 'help';

export function matchMenuAction(text: string): MenuAction | null {
  const normalized = text.trim();

  if (normalized === BUTTONS.newAyah || normalized === 'آیه جدید' || normalized === 'ایه جدید') {
    return 'ayah';
  }

  if (normalized === BUTTONS.istikhara || normalized === 'استخاره') {
    return 'istikhara';
  }

  if (
    normalized === BUTTONS.selectReciter ||
    normalized === 'انتخاب قاری' ||
    normalized === 'انتخاب قاري'
  ) {
    return 'reciter';
  }

  if (normalized === BUTTONS.help || normalized === 'راهنما') {
    return 'help';
  }

  return null;
}

export function mainMenuKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: BUTTONS.istikhara, callback_data: 'menu_istikhara' },
        { text: BUTTONS.newAyah, callback_data: 'menu_ayah' },
      ],
      [
        { text: BUTTONS.help, callback_data: 'menu_help' },
        { text: BUTTONS.selectReciter, callback_data: 'menu_reciter' },
      ],
    ],
  };
}

export function inputMenuKeyboard() {
  return {
    keyboard: [
      [{ text: BUTTONS.istikhara }, { text: BUTTONS.newAyah }],
      [{ text: BUTTONS.help }, { text: BUTTONS.selectReciter }],
    ],
    resize_keyboard: true,
    one_time_keyboard: false,
    is_persistent: true,
  };
}

export function fitTelegramCaption(text: string, limit = 1024): string {
  const normalized = text.replace(/<\/?blockquote[^>]*>/gi, '');
  if (normalized.length <= limit) {
    return normalized;
  }

  let cut = normalized.slice(0, limit - 1);
  const openBold = (cut.match(/<b>/gi) || []).length;
  const closeBold = (cut.match(/<\/b>/gi) || []).length;
  if (openBold > closeBold) {
    cut += '</b>';
  }

  return `${cut}…`;
}

export function reciterKeyboard(currentReciterId?: string) {
  return {
    inline_keyboard: RECITERS.map((reciter) => [
      {
        text: reciter.id === currentReciterId ? `✅ ${reciter.name}` : reciter.name,
        callback_data: `reciter:${reciter.id}`,
      },
    ]),
  };
}

export function helpKeyboard(dailyEnabled: boolean) {
  return {
    inline_keyboard: [
      [{ text: BUTTONS.repeatLastAyah, callback_data: 'repeat_last_ayah' }],
      [
        {
          text: dailyEnabled ? BUTTONS.disableDaily : BUTTONS.enableDaily,
          callback_data: dailyEnabled ? 'daily_off' : 'daily_on',
        },
      ],
    ],
  };
}

export function istikharaConfirmationKeyboard() {
  return {
    inline_keyboard: [
      [
        {
          text: BUTTONS.confirmIstikhara,
          callback_data: 'confirm_istikhara',
        },
      ],
    ],
  };
}
