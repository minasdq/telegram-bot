type MessageEntity = {
  type: 'bold' | 'italic' | 'blockquote';
  offset: number;
  length: number;
};

type FormattedLine = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  quote?: boolean;
};

function buildFormattedMessage(lines: Array<FormattedLine | ''>) {
  let text = '';
  const entities: MessageEntity[] = [];

  lines.forEach((line, index) => {
    if (index > 0) {
      text += '\n';
    }

    if (!line || !line.text) {
      return;
    }

    const offset = text.length;
    text += line.text;
    const length = line.text.length;

    if (line.quote) {
      entities.push({ type: 'blockquote', offset, length });
    }
    if (line.bold) {
      entities.push({ type: 'bold', offset, length });
    }
    if (line.italic) {
      entities.push({ type: 'italic', offset, length });
    }
  });

  return { text, entities };
}

export const MESSAGES = {
  fa: {
    welcome:
      '🌙 سلام، خوش اومدی به جمع ما!\n\nاینجا قراره با آیات زیبای قرآن، لحظه‌هامون رو نورانی‌تر کنیم. ✨\n\nاز منوی پایین شروع کن و گزینه دلخواهت رو انتخاب کن.',
    menuReady: 'از منوی پایین یکی را انتخاب کنید:',
    errorMessage: '❌ مشکلی پیش آمد. لطفا دوباره امتحان کنید.',
    invalidCommand: '❌ فرمان نامعلوم. لطفا از منوی پایین استفاده کنید.',

    istikharaPreparation: buildFormattedMessage([
      { text: 'آداب استخاره', bold: true },
      '',
      { text: 'سوره اخلاص (سه مرتبه):', bold: true },
      { text: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', bold: true, quote: true },
      {
        text: '﴿ قُلْ هُوَ اللَّهُ أَحَدٌ ۞ اللَّهُ الصَّمَدُ ۞ لَمْ يَلِدْ وَلَمْ يُولَدْ ۞ وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ ﴾',
        bold: true,
        quote: true,
      },
      '',
      { text: 'صلوات (سه مرتبه):', bold: true },
      { text: 'اللّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ وَآلِ مُحَمَّدٍ', italic: true, quote: true },
      '',
      { text: 'دعای مخصوص استخاره:', bold: true },
      {
        text: 'اللّٰهُمَّ إِنِّی تَفَأَّلْتُ بِکِتابِکَ، وَتَوَکَّلْتُ عَلَیْکَ، فَأَرِنِی مِنْ کِتابِکَ مَا هُوَ مَکْتُومٌ مِنْ سِرِّکَ الْمَکْنُونِ فِی غَیْبِکَ.',
        italic: true,
        quote: true,
      },
    ]),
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
