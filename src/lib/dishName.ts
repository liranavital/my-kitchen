/**
 * שם המאכל מתוך שיחה: "פרחי מה שלומך? הבטחתי לך, הנה הפשטידה של דליה".
 * העיקרון: ברכה או שאלה הן אף פעם לא שם. כשלא ברור מה השם מחזירים ריק: שדה ריק עדיף על שם לא נכון.
 */
import { PROFILE } from '../data/profile';
import { guessCategories } from './guessCategory';
import { STARTS_WITH_LAMED } from './ingredientName';
import { isAmount, isVerb, withoutAnd, withoutTake } from './paragraph';

const END = '(?=$|[\\s,.!?:])';
const FILLER = new RegExp(`^(?:(?:אז|נו|טוב|ככה|אוקיי?|יאללה|בקיצור|בקצרה|רגע|כן|ו?גם|הינה)${END}[\\s,.:]*)+`);
const HELLO = new RegExp(`^(?:בס"ד|ב"ה|בעז"ה|הי+|היוש|הלו+|ראש חודש(?: טוב| שמח)?|חודש טוב|שנה טובה|מועדים לשמחה|(?:חג )?(?:פסח|פורים|חנוכה|סוכות|שבועות) שמח|שלום|אהלן|שבוע טוב|בוקר טוב|צהריים טובים|ערב טוב|לילה טוב|שבת שלום|חג שמח|מה (?:שלומ(?:ך|כם)|נשמע|קורה|המצב|איתך|העניינים)|תודה(?: רבה)?|סליחה|ביי|יופי|מעולה|אחלה|סבבה|וואו|בום)${END}`);
/** למי פונים. "פרחי כרובית" ו"אמא של דליה" הם לא פנייה, ולכן בודקים גם מה בא אחרי */
const CALL = new RegExp(`^(?:${PROFILE.name}[א-ת]{0,3}(?:['׳’][א-ת]{0,3})?|אי?מא(?:'לה|לה)?|סבתא|מאמי|מאמוש|מותק|מתוקה|חמודה|יקירתי|יקרה|אהובה|נשמה|כפרה|לכולם|לכולן)${END}`);
/** מילים של שיחה. הן לא מופיעות בשם של מאכל, ומי שבא מיד אחריהן יכול להיות השם */
const TALK =
  'לי|לך|לכם|לכן|אותך|אלי?יך|עלי?יך|איתך|כאן|אני|אנחנו|הנה|זה|זו|זאת|תקשיבי|תראי|שמעי|תשמעי|תרשמי|תגידי|תיהני|הבטחתי|שלחתי|שולחת|מעבירה|מצרפת|מצורף|מצורפת|מצאתי|ניסיתי|הכנתי|עשיתי|רציתי|' +
  'אמרתי|סיפרתי|כתבתי|העתקתי|קיבלתי|דיברתי|דיברנו|נזכרתי|חשבתי|ביקשת|ביקשתי|רצית|שאלת|אמרת|אהבת|אהבתם|אהבתן|ביקשתם|רציתם|זוכרת|טעמת|אכלנו|אכלת|יצא|יצאו|היה|הייתה|היו|היא|הוא|הם|כולם|נתנה|נתן|שלחה|שלח|העבירה|תעבירי|מסרה|אמרה|אמר|ביקשה|ביקשו|הביאה|לימדה|סיפרה|הכינה|עשתה|תשמרי|בבקשה|מקליטה|נוסעת|תרשמו|איזה|איזו|מסר|רוצה|עשית|הכנת|הבאת|הבאתי|נתת|לימדת|סיפרת|שלחת|לגבי|אחראית|ביקשנו|רצינו|סיכמנו|שאלו|שאלה';
const TALK_WORD = new RegExp(`^(?:${TALK})$`);
const HAS_TALK = new RegExp(`(?:^|\\s)(?!של)ו?(?:כ?ש)?(?:${TALK})${END}`);
const WHEN = /^(?:אתמול|היום|אמש|השבוע|בשבת|סוף|גם|את|על)$/;
/** כאן השם נגמר: "עוגת הגזר אז ככה", "הפשטידה כמו שאמרתי" */
const AFTER_NAME = /^(?:אז|כי|ככה|כמו|לפני|אחרי|של(?:ה|ו|הם|הן)|מ?אתמול|היום|מה?שבת|סוף|פשוט|רק|גם|שוב|כבר|אבל|או|יש|מאוד|ממש|את|איך|מה|אם|נכון|ואז|וגם|ואת|ל[-־]?\d.*|ש(?:ה?ילדים|הנכדים|כולם|אני|אנחנו|היא|הוא|אי?מא|אבא|סבתא))$/;
const MAKING = /^(?:עושים|עושה|לעשות|מכינים|מכינה|להכין|ה?סוד)$/;
/** "מאפינס גבינה זה הלהיט של הנכדים": מספרים על המאכל, והשם הוא מה שלפני */
const IS = /^(?:זה|זו|זאת|הוא|היא|הם|הן)$/;
const DANGLING = /^(?:של|עם|על|בלי|מ|ב|ל)$/;
const LONGEST = 7;

const plain = (word: string) => word.replace(/[,.!?:;"״]+$/, '');
/** "שלי" ו"שלך" הם חלק מהשם: "הקציצות של אמא שלי" */
export const isTalk = (word: string) => !/^של/.test(word) && isTalkWord(word);
const isTalkWord = (word: string) => TALK_WORD.test(plain(word).replace(/^ו?(?:כ?ש)?(?=.{2})/, '')) || TALK_WORD.test(plain(word)) || ASKING.test(plain(word));
/** מבקשים ממנה משהו: "תעבירי", "תגלי". "תפוחי אדמה" ו"מרק תימני" הם אוכל */
const ASKING = /^ת(?!ימנ|איל|וניס|ורכ|פוח|בשיל|ות|מרי|לת|אי)[א-ת]{2,5}י$/;
/** "דוד משה:" הוא מי שמדבר, ו"סבתא רחל קציצות" כבר אומר מה מכינים */
const PERSON = /^(?:ה?דודה?|סבתא|סבא|אבא|אי?מא|אחותי|גיסתי|חמותי|ה?שכנ(?:ה|ים))(?:\s+(?:של\s+)?\S+)?$/;

/** ממי או מאיפה המתכון: "עוגת גזר מחברה בעבודה". זה כבר לא השם */
const SOURCE = /^מ(?:ה|אי?|ב)?(?:חבר(?:ה|ות)|שכנ(?:ה|ות)|דודה|סבתא|אמא|אימא|גיסתי|אחותי|חמותי|בתי|עבודה|מחברת|ספר|בלוג|קורס|עיתון|אתר|אינטרנט|אינסטגרם|טיקטוק|טלוויזיה|יוטיוב|פייסבוק|קבוצה|תוכנית)(?:$|[\s,.!?:])/;

/** מוריד מההתחלה ברכות ופניות: "אז פרחי, מה שלומך? עוגת דבש" הוא "עוגת דבש" */
export function withoutHello(text: string): string {
  let rest = text.trim();
  for (;;) {
    rest = rest.replace(FILLER, '');
    const hello = rest.match(HELLO)?.[0];
    const call = hello ? undefined : rest.match(CALL)?.[0];
    const said = hello ?? call;
    if (!said) return rest;
    const after = rest.slice(said.length);
    const next = after.replace(/^[\s,.!?:]+/, '');
    if (call && next && !/^\s*[,.!?:]/.test(after) && !HELLO.test(next) && !CALL.test(next) && !isTalk(next.split(' ', 1)[0])) return rest;
    rest = next;
  }
}

/** ברכה, שאלה, או משפט שמישהי אומרת. שום דבר מזה הוא לא שם של מתכון */
export function isChatter(text: string): boolean {
  const rest = withoutHello(text);
  // "דודה תקווה מוסרת לך מתכון:" מציג את המתכון, והוא לא השם שלו
  return !rest || /[?؟]$|\sו?ה?מתכון:?$/.test(text) || HAS_TALK.test(text) || text.split(/\s+/).some((w) => ASKING.test(plain(w))) || rest !== text.trim().replace(FILLER, '');
}

const isDish = (word: string) => guessCategories(plain(word)) !== undefined;
/** "לשקשוקה צריך שש ביצים" הוא מתכון לשקשוקה, ו"רציתי לשתף אותך בסלט העדשים" הוא סלט העדשים */
export const withoutFor = (name: string) => (/^[לב]/.test(name) && !STARTS_WITH_LAMED.test(name) && isDish(name.slice(1).split(' ')[0]) ? name.slice(1) : name);

/** מאכלים שהם גם מצרך. "עוף, 2 בצלים, אורז" היא רשימה בלי שם, ו"עוף בתנור, 2 בצלים" כבר אומר מה מכינים */
const RAW = /^ו?ה?(?:עוף|בשר|דגים?|סלמון|תפוחי|אורז|טחינה|חומוס|שוקולד|פסטה|ספגטי|כבד|טופו|קינואה|בורגול|שעועית|אפונה|תירס|כרובית|ברוקולי|פטריות|בטטה|בטטות|קטניות|גזר|כרוב|ירקות|טונה|הודו|ביצים|חלבה|לחם|פית(?:ה|ות)|נקניקיות|פתיתים|קוסקוס|במיה|לוביה|עדשים|סולת)$/;
export function isIngredientOnly(text: string): boolean {
  const words = text.split(/[\s,]+/).filter(Boolean);
  return !words.some((w) => isDish(w) && !RAW.test(w)) && !(words.some(isDish) && words.some((w) => /^(?:עם|של|ב[א-ת]{3,})$/.test(w)));
}

/**
 * שורה שיכולה להיות שם כמו שהיא. עם מאכל מוכר מקבלים גם שם ארוך. בלי מאכל מוכר רק כמה מילים,
 * ובלי פיסוק: "גילה שלחה את זה, לא ניסיתי." הוא משפט ולא מתכון.
 */
export function isPlainName(text: string): boolean {
  if (isChatter(text) || HAS_OBJECT.test(text)) return false;
  const words = text.trim().replace(/[:,\s]+$/, '').split(/\s+/);
  if (words.some(isDish)) return words.length <= LONGEST && !/[.!?]\s/.test(text) && !words.some((w) => SOURCE.test(w)) && !/מתכון\s+[^\sל]\S*\s/.test(text);
  const name = words.join(' ');
  return words.length <= 4 && !/[,.!?]|מתכון של /.test(name) && !PERSON.test(name);
}

/** "הסופגניות מ2019", "הבורקס שהילדים טרפו", "הפשטידה שהבטחתי": מכאן זה כבר סיפור ולא שם */
const STORY = new RegExp(`\\s+(?:מ[-־]?\\d|ש(?:ה?ילדים|הנכדים|כולם|אי?מא|אבא|סבתא|${TALK})(?![א-ת])|\\p{Extended_Pictographic}).*$`, 'u');
/** "המתכון של הפשטידה": שם קצר, למקרה שלא ייאמר אחר כך שם מלא */
export const nicknameIn = (text: string): string => text.match(/(?:מתכון|פתק|דף)\s+(?:ה\S+\s+)?של\s+ה[-־]?([א-תa-z][^,.!?:]*)/i)?.[1].replace(STORY, '').replace(/\s*[-–]?\s*$/, '') ?? '';

/** "לסלט חצילים את קולה": אחרי "את" כבר מסבירים מה עושים */
const HAS_OBJECT = /\sאת\s/;

/** השם מתחיל במילה from, ונמשך עד סוף המשפט או עד מילה שכבר חוזרת לשיחה */
function nameFrom(words: string[], from: number): string[] {
  const name: string[] = [];
  for (const word of words.slice(from, from + LONGEST)) {
    // "החומוס שלי" אצלה בספר הוא כבר לא שלי. "הקציצות של אמא שלי" נשאר
    if (name.length > 0 && (/^\(/.test(word) || (/^של(?:י|ך|נו)$/.test(plain(word)) && !name.includes('של')))) break;
    // אחרי "של" בא תמיד שם: "של אמא", "של מיכל" (מיכל היא גם מידה)
    if (name.length > 0 && name.at(-1) !== 'של' && (AFTER_NAME.test(word) || SOURCE.test(word) || /^אי?מא$/.test(word) || isTalk(word) || isAmount(word) || isVerb(word) || isVerb(withoutAnd(word)))) break;
    name.push(word);
  }
  while (DANGLING.test(name.at(-1) ?? '')) name.pop();
  // "הקציצות פרסה", "הפשטידת פטריות": כך מדברים, ובספר כתוב "קציצות פרסה"
  if (name.length > 1 && /^ה[א-ת]{3}/.test(name[0]) && isDish(name[0]) && (/ת$/.test(name[0]) ? !/^(?:ה|של$|ב[א-ת]{3,}$|עם$)/.test(name[1]) : /^(?!ה|של|ב|מ|עם|כמו|ל|ש|עוד$|אבל$|כבר$|ככה$|רגע$|טוב)[א-ת]{3,}$/.test(name[1]))) name[0] = name[0].slice(1);
  return name;
}

/** סוף של משפט. אימוג'י באמצע שורה מפריד כמו נקודה */
const CLAUSE = /[,.!?:;()]+(?=\s|$)|\s[-–]\s|\s*\p{Extended_Pictographic}[\p{Emoji_Modifier}\uFE0F\u200d\p{Extended_Pictographic}]*\s*/u;

/**
 * שם שנאמר בדרך אגב: "המתכון של אמא שלי למרק שעועית", "שלחתי לך את הלזניה של מיכל", "אתמול הכנתי קציצות ברוטב".
 * חוץ מאחרי "מתכון ל..." השם חייב להתחיל במאכל מוכר, אחרת "הנה התמונות" היה נהפך למתכון.
 */
export function dishNameIn(text: string): string {
  const clauses = text.split(CLAUSE).map((c) => c.trim()).filter(Boolean);
  for (const [n, clause] of clauses.entries()) {
    // "הכי פשוט בעולם, לוקחים כרובית שלמה"
    const words = withoutTake(withoutHello(clause)).split(/\s+/).filter(Boolean);
    // "מאמא מיה 🍕 בצק פיצה": אחרי ההפסקה נשאר רק השם
    if (n > 0 && words.length <= 4 && words.some(isDish) && !words.some(isAmount) && !isChatter(clause) && !HAS_OBJECT.test(clause)) return withoutFor(words.join(' '));
    const recipe = words.findIndex((w) => /^(?:[הל]|ת['׳’])?מתכון$/.test(w));
    if (recipe >= 0) {
      const at = words.findIndex((w, i) => i > recipe && i <= recipe + 5 && /^ל[א-ת]{2,}/.test(w) && !isTalk(w) && !/^לי$/.test(w));
      if (at > 0 && (at === recipe + 1 || words[recipe + 1] === 'של' || isDish(words[at]))) return ['מתכון', ...nameFrom(words, at)].join(' ');
    }
    for (const [i, word] of words.entries()) {
      if (!isDish(word)) continue;
      const name = nameFrom(words, i);
      let before = i - 1;
      while (before >= 0 && WHEN.test(words[before])) before--;
      // "המתכון המקורי של קרפלך"
      const ofRecipe = words[before] === 'של' && recipe >= 0 && before - recipe <= 2 && !word.startsWith('ה');
      const presented = before >= 0 ? ofRecipe || isTalk(words[before]) || MAKING.test(words[before]) : i > 0 || name.length === words.length || SOURCE.test(words[name.length]) || (IS.test(words[name.length]) && !isIngredientOnly(name.join(' '))) || word.startsWith('ה') || withoutFor(word) !== word;
      if (presented) return withoutFor(name.join(' '));
      break;
    }
  }
  return introduced(text);
}

/** "תקשיבי, הלימונדה של דני:" ומיד הרשימה: מאכל שלא מוכר לנו, אבל ברור שמציגים אותו */
function introduced(text: string): string {
  const last = text.match(/(?:^|[\s,.!?])([^,.!?:]{3,60}?)\s*[:\-–]$/)?.[1].split(' ') ?? [];
  const at = last.findIndex((w, i) => i > 0 && /^ה[א-ת]{3,}$/.test(w) && !NOT_FOOD.test(w) && (last[i - 1] === 'את' || isTalk(last[i - 1])));
  const name = at > 0 ? nameFrom(last, at) : [];
  // "הנה הסחוג שביקשת:": אחרי השם מותר שתבוא רק שיחה
  return name.length > 0 && (at + name.length === last.length || isTalk(last[at + name.length]) || /^של/.test(last[at + name.length])) ? name.join(' ') : '';
}
const NOT_FOOD = /^ה(?:מתכון|רשימה|הוראות|תמונ|מצרכים|מרכיבים|פרטים|הודעה|כמויות|כול|סוד|דבר|סיפור|קישור|ילדים|בנות|נוסח|גרסה|עתק|חומרים|כנה)/;
