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
  | 'mimouna'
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
  shabbat: { id: 'shabbat', label: 'שבת', emoji: '🕯️', greeting: 'שבת שלום', keywords: ['שבת', 'חלה', 'חלות', 'חמין', 'קוגל'] },
  'rosh-hashana': { id: 'rosh-hashana', label: 'ראש השנה', emoji: '🍎', greeting: 'שנה טובה ומתוקה', keywords: ['ראש השנה', 'דבש', 'תפוח', 'תפוחים', 'רימון', 'רימונים', 'לקח', 'עוגת דבש'] },
  'yom-kippur': { id: 'yom-kippur', label: 'יום כיפור', emoji: '🤍', greeting: 'גמר חתימה טובה', keywords: ['כיפור', 'סעודה מפסקת', 'מפסקת', 'שבירת הצום'] },
  sukkot: { id: 'sukkot', label: 'סוכות', emoji: '🌿', greeting: 'חג סוכות שמח', keywords: ['סוכות', 'סוכה', 'ממולא', 'ממולאים'] },
  hanukkah: { id: 'hanukkah', label: 'חנוכה', emoji: '🕎', greeting: 'חנוכה שמח', keywords: ['חנוכה', 'סופגנייה', 'סופגניה', 'סופגניות', 'לביבה', 'לביבות', 'לטקס', 'לאטקס'] },
  'tu-bishvat': { id: 'tu-bishvat', label: 'ט"ו בשבט', emoji: '🌳', greeting: 'ט"ו בשבט שמח', keywords: ['שבט', 'פירות יבשים', 'תמרים', 'תאנים'] },
  purim: { id: 'purim', label: 'פורים', emoji: '🎭', greeting: 'פורים שמח', keywords: ['פורים', 'אוזני המן', 'אזני המן', 'משלוח מנות', 'משלוחי מנות'] },
  pesach: { id: 'pesach', label: 'פסח', emoji: '🍷', greeting: 'חג פסח שמח', keywords: ['פסח', 'מצה', 'מצות', 'חרוסת', 'קניידלך', 'כופתאות'] },
  mimouna: { id: 'mimouna', label: 'מימונה', emoji: '🍯', greeting: 'תרבחו ותסעדו', keywords: ['מימונה', 'מופלטה', 'מופלטות', 'מופלטת'] },
  'lag-baomer': { id: 'lag-baomer', label: 'ל"ג בעומר', emoji: '🔥', greeting: 'ל"ג בעומר שמח', keywords: ['מנגל', 'על האש', 'שיפוד', 'שיפודים', 'מדורה'] },
  shavuot: { id: 'shavuot', label: 'שבועות', emoji: '🧀', greeting: 'חג שבועות שמח', keywords: ['שבועות', 'גבינה', 'גבינות', 'בלינצס', 'חלבי', 'חלבית'] },
};

/** [חודש עברי, יום, אורך בימים] – לפי המנהג בארץ. המימונה היא ערב ולא יום, ולכן היא ב-isMimouna */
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

interface HebrewDate {
  month: string;
  day: number;
}
/** כל הצעה שואלת על עשרות ימים, ותמיד על אותם ימים */
const converted = new Map<number, HebrewDate>();

/** תאריך עברי (שם חודש באנגלית + יום) של יום אזרחי מקומי */
export function hebrewDate(date: Date): HebrewDate {
  // שעה 12:00 UTC של אותו יום מקומי – בלי בעיות של אזור זמן
  const utcNoon = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  let hebrew = converted.get(utcNoon);
  if (!hebrew) {
    const parts = fmt.formatToParts(new Date(utcNoon));
    converted.set(utcNoon, (hebrew = { month: parts.find((p) => p.type === 'month')!.value, day: Number(parts.find((p) => p.type === 'day')!.value) }));
  }
  return hebrew;
}

/** מספר 1–30 באותיות עבריות, כמו בלוח שנה: י׳, ט״ו, כ״ג */
export function hebrewNumeral(n: number): string {
  const ones = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'];
  const tens = ['', 'י', 'כ', 'ל'];
  const letters = n === 15 ? 'טו' : n === 16 ? 'טז' : tens[Math.floor(n / 10)] + ones[n % 10];
  if (!letters) return String(n);
  return letters.length === 1 ? `${letters}׳` : `${letters.slice(0, -1)}״${letters.slice(-1)}`;
}

/** "י׳ בטבת" */
export function hebrewDateLabel(date: Date): string {
  const utcNoon = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  const parts = new Intl.DateTimeFormat('he-u-ca-hebrew', { day: 'numeric', month: 'long', timeZone: 'UTC' }).formatToParts(new Date(utcNoon));
  const day = Number(parts.find((p) => p.type === 'day')?.value);
  const month = parts.find((p) => p.type === 'month')?.value;
  if (!day || !month) return parts.map((p) => p.value).join('');
  return `${hebrewNumeral(day)} ב${month}`;
}

export interface OccasionMoment {
  occasion: Occasion;
  /** 0 = היום/החג כבר התחיל */
  daysUntil: number;
  /** כשהחג כבר מתקיים: איזה יום בחג (1 = ראשון) */
  dayOf?: number;
  length: number;
}

/** החגים שעכשיו או בטווח של `horizon` ימים, לפי הסדר */
export function holidaysNear(today: Date, horizon: number): OccasionMoment[] {
  const near: OccasionMoment[] = [];
  for (let offset = -7; offset <= horizon; offset++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    const { month, day } = hebrewDate(d);
    for (const [id, months, start, length] of HOLIDAY_DATES) {
      if (months.includes(month) && day === start) {
        const end = offset + length - 1;
        if (end < 0) continue; // החג כבר נגמר
        near.push(offset <= 0 ? { occasion: OCCASIONS[id], daysUntil: 0, dayOf: 1 - offset, length } : { occasion: OCCASIONS[id], daysUntil: offset, length });
      }
    }
  }
  return near;
}

/** החג הקרוב (או הנוכחי) בטווח של `horizon` ימים */
export const nextHoliday = (today: Date, horizon = 30): OccasionMoment | null => holidaysNear(today, horizon)[0] ?? null;

/** המימונה מתחילה כשפסח יוצא. כשהוא יוצא בערב שבת, חוגגים אותה במוצאי שבת */
export function isMimouna(date: Date): boolean {
  const { month, day } = hebrewDate(date);
  return month === 'Nisan' && (date.getDay() === 0 ? day === 22 || day === 23 : day === 22 && date.getDay() !== 6);
}

/** ימים עד שישי הקרוב (0 = היום שישי, ובשבת עצמה = 0) */
export function daysUntilShabbat(today: Date): number {
  const dow = today.getDay(); // 0 ראשון ... 5 שישי, 6 שבת
  return dow === 6 ? 0 : (5 - dow + 7) % 7;
}

/** מה כדאי להציע במסך הבית: חג (עד שבועיים לפני) עדיף על שבת, ושבת מיום חמישי */
export function featuredOccasion(today: Date): OccasionMoment | null {
  const holiday = nextHoliday(today, 14);
  if (holiday) return holiday;
  const toShabbat = daysUntilShabbat(today);
  if (toShabbat <= 1) return { occasion: OCCASIONS.shabbat, daysUntil: toShabbat, length: 1 };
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

/** היום העברי מתחיל בערב. שעה קבועה מספיקה כאן: רק מחליטים מתי האפליקציה נרגעת */
const EVENING = 18;
const tonight = (date: Date): Date => new Date(date.getFullYear(), date.getMonth(), date.getDate() + (date.getHours() >= EVENING ? 1 : 0));

/** יום כיפור, מהערב שבו הוא נכנס ועד חצות שאחריו */
export const isYomKippur = (date: Date): boolean =>
  [date, tonight(date)].some((d) => {
    const { month, day } = hebrewDate(d);
    return month === 'Tishri' && day === 10;
  });

/**
 * ימי צום ואבל (כולל הדחיות כשהם נופלים בשבת). ביום כזה האפליקציה שקטה: בלי משפטים שמחים.
 * יום כיפור, תשעה באב, יום השואה ויום הזיכרון מתחילים כבר בערב שלפני.
 */
export const isQuietDay = (date: Date): boolean => quietFrom(date) !== null || quietFrom(tonight(date)) === 'evening';

function quietFrom(date: Date): 'evening' | 'dawn' | null {
  const { month, day } = hebrewDate(date);
  const dow = date.getDay();
  const postponable = (d: number) => (day === d && dow !== 6) || (day === d + 1 && dow === 0);
  const memorial =
    (month === 'Nisan' && ((day === 27 && dow >= 1 && dow <= 4) || (day === 26 && dow === 4) || (day === 28 && dow === 1))) || // יום השואה
    (month === 'Iyar' && ((day === 4 && dow === 2) || (day === 5 && dow === 1) || (dow === 3 && (day === 2 || day === 3)))); // יום הזיכרון
  if (memorial || (month === 'Tishri' && day === 10) || (month === 'Av' && postponable(9))) return 'evening';
  const fast =
    (month === 'Tishri' && postponable(3)) || // צום גדליה
    (month === 'Tevet' && day === 10) ||
    (month.startsWith('Adar') && month !== 'Adar I' && ((day === 13 && dow !== 6) || (day === 11 && dow === 4))) || // תענית אסתר
    (month === 'Tamuz' && postponable(17));
  return fast ? 'dawn' : null;
}
