const RTL = '\u202B';
const PDF = '\u202C';

const rtl = (text: string) => {
  return `${RTL}${text}${PDF}`;
};

export const MESSAGES = {
  fa: {
    welcome:
      '🌙 سلام، خوش اومدی به جمع ما!\n\nاینجا قراره با آیات زیبای قرآن، لحظه‌هامون رو نورانی‌تر کنیم. ✨\n\nاز منوی پایین شروع کن و گزینه دلخواهت رو انتخاب کن.',
    menuReady: 'از منوی پایین یکی را انتخاب کنید:',
    errorMessage: '❌ مشکلی پیش آمد. لطفا دوباره امتحان کنید.',
    invalidCommand: '❌ فرمان نامعلوم. لطفا از منوی پایین استفاده کنید.',
    queueAdded: '✅ آیه در حال آماده‌سازی است. لطفا منتظر بمانید...',

    istikharaQueued: '📿 استخاره در حال آماده‌سازی است. لطفا منتظر بمانید...',
    istikharaPreparation: [
      rtl('<b>آداب استخاره</b>'),
      '',
      rtl('<b>سوره اخلاص (سه مرتبه):</b>'),
      rtl('<blockquote><b>بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</b></blockquote>'),
      rtl(
        '<blockquote><b>﴿ قُلْ هُوَ اللَّهُ أَحَدٌ ۞ اللَّهُ الصَّمَدُ ۞ لَمْ يَلِدْ وَلَمْ يُولَدْ ۞ وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ ﴾</b></blockquote>',
      ),
      '',
      rtl('<b>صلوات (سه مرتبه):</b>'),
      rtl('<blockquote><i>اللّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ وَآلِ مُحَمَّدٍ</i></blockquote>'),
      '',
      rtl('<b>دعای مخصوص استخاره:</b>'),
      rtl(
        '<blockquote><i>اللّٰهُمَّ إِنِّی تَفَأَّلْتُ بِکِتابِکَ، وَتَوَکَّلْتُ عَلَیْکَ، فَأَرِنِی مِنْ کِتابِکَ مَا هُوَ مَکْتُومٌ مِنْ سِرِّکَ الْمَکْنُونِ فِی غَیْبِکَ.</i></blockquote>',
      ),
    ].join('\n'),
  },
};

export const BUTTONS = {
  newAyah: '📖 آیه جدید',
  istikhara: '📿 استخاره',
  confirmIstikhara: 'نیت کردم!',
};

export type MenuAction = 'ayah' | 'istikhara';

export function matchMenuAction(text: string): MenuAction | null {
  const normalized = text.trim();

  if (normalized === BUTTONS.newAyah || normalized === 'آیه جدید' || normalized === 'ایه جدید') {
    return 'ayah';
  }

  if (normalized === BUTTONS.istikhara || normalized === 'استخاره') {
    return 'istikhara';
  }

  return null;
}

export function mainMenuKeyboard() {
  return {
    keyboard: [[{ text: BUTTONS.istikhara }, { text: BUTTONS.newAyah }]],
    resize_keyboard: true,
    one_time_keyboard: false,
    is_persistent: true,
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
