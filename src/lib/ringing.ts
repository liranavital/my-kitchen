/** צלצול רצוף של דקה וחצי, ואחריו תזכורת קצרה כל שלוש דקות. מי שיצאה מהמטבח תשמע כשתחזור */
const LONG = 90_000;
const EVERY = 3 * 60_000;
const REMINDER = 10_000;
/** אחרי שעה ברור שאין אף אחת בבית */
const GIVE_UP = 60 * 60_000;

/** האם מצלצלים עכשיו, לפי הזמן שעבר מאז שהטיימר נגמר */
export const ringsAt = (ms: number): boolean => ms < LONG || (ms < GIVE_UP && ms % EVERY < REMINDER);
