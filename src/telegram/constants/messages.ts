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
      '🌙 *مقدمات استخاره*',
      '',
      '📖 *سوره اخلاص (سه مرتبه):*',
      '',
      '╭━━━ آیه قرآن ━━━╮',
      '*﴿ قُلْ هُوَ اللَّهُ أَحَدٌ ۞ اللَّهُ الصَّمَدُ ۞ لَمْ يَلِدْ وَلَمْ يُولَدْ ۞ وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ ﴾*',
      '╰━━━━━━━━━━━━━━╯',
      '',
      '🕊️ *صلوات (سه مرتبه):*',
      '',
      '_اللّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ وَآلِ مُحَمَّدٍ_',
      '',
      '🤲 *دعای مخصوص استخاره:*',
      '',
      '╭━━━ دعا ━━━╮',
      '_اللّٰهُمَّ إِنِّی تَفَأَّلْتُ بِکِتابِکَ، وَتَوَکَّلْتُ عَلَیْکَ، فَأَرِنِی مِنْ کِتابِکَ مَا هُوَ مَکْتُومٌ مِنْ سِرِّکَ الْمَکْنُونِ فِی غَیْبِکَ._',
      '╰━━━━━━━━━━╯',
    ].join('\n'),
  },
};

export const BUTTONS = {
  newAyah: '📖 آیه جدید',
  istikhara: '📿 استخاره',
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
    keyboard: [
      [{ text: BUTTONS.newAyah }, { text: BUTTONS.istikhara }],
    ],
    resize_keyboard: true,
    one_time_keyboard: false,
    is_persistent: true,
  };
}
