export const MESSAGES = {
  fa: {
    welcome: '🌙 سلام علیکم! به ربات آیه قرآنی خوش آمدید\n\nاز منوی پایین یکی را انتخاب کنید:',
    menuReady: 'از منوی پایین یکی را انتخاب کنید:',
    errorMessage: '❌ مشکلی پیش آمد. لطفا دوباره امتحان کنید.',
    invalidCommand: '❌ فرمان نامعلوم. لطفا از منوی پایین استفاده کنید.',
    queueAdded: '✅ آیه در حال آماده‌سازی است. لطفا منتظر بمانید...',
    istikharaQueued: '📿 استخاره در حال آماده‌سازی است. لطفا منتظر بمانید...',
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
