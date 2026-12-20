/**
 * לוח שנה עברי בלי אינטרנט ובלי ספריות: Intl יודע לחשב תאריך עברי (נתמך בספארי).
 * מזהה חגים קרובים ושבת, כדי להציע מתכונים מתאימים במסך הבית.
 */

export type OccasionId =
  | 'shabbat'
  | 'rosh-hashana'
  | 'yom-kippur'
  | 'sukkot'
  | 'hanukkah'
  | 'tu-bishvat'
  | 'purim'
  | 'pesach'
  | 'lag-baomer'
  | 'shavuot';

export interface Occasion {
  id: OccasionId;
  label: string;
  emoji: string;
  /** ברכה כשהחג כבר כאן */
  greeting: string;
  /** מילים בשמות/סיפורים של מתכונים שמתאימים לחג */
  keywords: string[];
}

export const OCCASIONS: Record<OccasionId, Occasion> = {
  shabbat: { id: 'shabbat', label: 'שבת', emoji: '🕯️', greeting: 'שבת שלום', keywords: ['שבת', 'חלה', 'חמין', 'קוגל'] },
  'rosh-hashana': { id: 'rosh-hashana', label: 'ראש השנה', emoji: '🍎', greeting: 'שנה טובה ומתוקה', keywords: ['ראש השנה', 'דבש', 'תפוח', 'רימון', 'לקח'] },
  'yom-kippur': { id: 'yom-kippur', label: 'יום כיפור', emoji: '🤍', greeting: 'גמר חתימה טובה', keywords: ['כיפור', 'מפסקת', 'שבירת הצום'] },
  sukkot: { id: 'sukkot', label: 'סוכות', emoji: '🌿', greeting: 'חג סוכות שמח', keywords: ['סוכות', 'ממולא'] },
  hanukkah: { id: 'hanukkah', label: 'חנוכה', emoji: '🕎', greeting: 'חנוכה שמח', keywords: ['חנוכה', 'סופגני', 'לביבות', 'לטקס'] },
  'tu-bishvat': { id: 'tu-bishvat', label: 'ט"ו בשבט', emoji: '🌳', greeting: 'ט"ו בשבט שמח', keywords: ['שבט', 'פירות יבשים', 'תמרים'] },
  purim: { id: 'purim', label: 'פורים', emoji: '🎭', greeting: 'פורים שמח', keywords: ['פורים', 'אוזני המן', 'משלוח מנות'] },
  pesach: { id: 'pesach', label: 'פסח', emoji: '🍷', greeting: 'חג פסח שמח', keywords: ['פסח', 'מצה', 'חרוסת', 'כשר לפסח', 'קניידלך'] },
  'lag-baomer': { id: 'lag-baomer', label: 'ל"ג בעומר', emoji: '🔥', greeting: 'ל"ג בעומר שמח', keywords: ['מנגל', 'על האש', 'שיפוד'] },
  shavuot: { id: 'shavuot', label: 'שבועות', emoji: '🧀', greeting: 'חג שבועות שמח', keywords: ['שבועות', 'גבינה', 'בלינצ', 'חלבי'] },
};

/** [חודש עברי, יום, אורך בימים] – לפי המנהג בארץ */
const HOLIDAY_DATES: [OccasionId, string[], number, number][] = [
  ['rosh-hashana', ['Tishri'], 1, 2],
  ['yom-kippur', ['Tishri'], 10, 1],
  ['sukkot', ['Tishri'], 15, 7],
  ['hanukkah', ['Kislev'], 25, 8],
  ['tu-bishvat', ['Shevat'], 15, 1],
  ['purim', ['Adar', 'Adar II'], 14, 1],
  ['pesach', ['Nisan'], 15, 7],
  ['lag-baomer', ['Iyar'], 18, 1],
  ['shavuot', ['Sivan'], 6, 1],
];

const fmt = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long', timeZone: 'UTC' });

/** תאריך עברי (שם חודש באנגלית + יום) של יום אזרחי מקומי */
export function hebrewDate(date: Date): { month: string; day: number } {
  // שעה 12:00 UTC של אותו יום מקומי – בלי בעיות של אזור זמן
  const utcNoon = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  const parts = fmt.formatToParts(new Date(utcNoon));
  return { month: parts.find((p) => p.type === 'month')!.value, day: Number(parts.find((p) => p.type === 'day')!.value) };
}

export function hebrewDateLabel(date: Date): string {
  const utcNoon = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  return new Intl.DateTimeFormat('he-u-ca-hebrew', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(utcNoon));
}

export interface OccasionMoment {
  occasion: Occasion;
  /** 0 = היום/החג כבר התחיל */
  daysUntil: number;
  /** כשהחג כבר מתקיים: איזה יום בחג (1 = ראשון) */
  dayOf?: number;
  length: number;
}

/** החג הקרוב (או הנוכחי) בטווח של `horizon` ימים */
export function nextHoliday(today: Date, horizon = 30): OccasionMoment | null {
  for (let offset = -7; offset <= horizon; offset++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    const { month, day } = hebrewDate(d);
    for (const [id, months, start, length] of HOLIDAY_DATES) {
      if (months.includes(month) && day === start) {
        const end = offset + length - 1;
        if (end < 0) continue; // החג כבר נגמר
        if (offset <= 0) return { occasion: OCCASIONS[id], daysUntil: 0, dayOf: 1 - offset, length };
        return { occasion: OCCASIONS[id], daysUntil: offset, length };
      }
    }
  }
  return null;
}

/** ימים עד שישי הקרוב (0 = היום שישי, ובשבת עצמה = 0) */
export function daysUntilShabbat(today: Date): number {
  const dow = today.getDay(); // 0 ראשון ... 5 שישי, 6 שבת
  return dow === 6 ? 0 : (5 - dow + 7) % 7;
}

/** מה כדאי להציע במסך הבית: חג (עד שבועיים לפני) עדיף על שבת, ושבת מיום רביעי */
export function featuredOccasion(today: Date): OccasionMoment | null {
  const holiday = nextHoliday(today, 14);
  if (holiday) return holiday;
  const toShabbat = daysUntilShabbat(today);
  if (toShabbat <= 2) return { occasion: OCCASIONS.shabbat, daysUntil: toShabbat, length: 1 };
  return null;
}

export function occasionHeadline(m: OccasionMoment): string {
  const { occasion, daysUntil, dayOf, length } = m;
  if (daysUntil === 0) {
    if (occasion.id === 'shabbat') return `${occasion.greeting} ${occasion.emoji}`;
    return length > 1 && dayOf ? `${occasion.greeting}! יום ${dayOf} מתוך ${length} ${occasion.emoji}` : `${occasion.greeting}! ${occasion.emoji}`;
  }
  const when = daysUntil === 1 ? 'מחר' : daysUntil === 2 ? 'בעוד יומיים' : `בעוד ${daysUntil} ימים`;
  return `${occasion.label} ${when} ${occasion.emoji}`;
}
