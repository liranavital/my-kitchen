/**
 * שם המאכל מתוך שיחה: "פרחי מה שלומך? הבטחתי לך, הנה הפשטידה של דליה".
 * העיקרון: ברכה או שאלה הן אף פעם לא שם. כשלא ברור מה השם מחזירים ריק: שדה ריק עדיף על שם לא נכון.
 */
import { PROFILE } from '../data/profile';
import { guessCategories } from './guessCategory';
import { isAmount, isVerb, withoutAnd } from './paragraph';

const END = '(?=$|[\\s,.!?:])';
const FILLER = new RegExp(`^(?:(?:אז|נו|טוב|ככה|אוקיי?|יאללה)${END}[\\s,.:]*)+`);
const HELLO = new RegExp(`^(?:הי+|הלו+|שלום|אהלן|שבוע טוב|בוקר טוב|צהריים טובים|ערב טוב|לילה טוב|שבת שלום|חג שמח|מה (?:שלומ(?:ך|כם)|נשמע|קורה|המצב|איתך|העניינים)|תודה(?: רבה)?|ביי)${END}`);
/** למי פונים. "פרחי כרובית" ו"אמא של דליה" הם לא פנייה, ולכן בודקים גם מה בא אחרי */
const CALL = new RegExp(`^(?:${PROFILE.name}[א-ת]{0,3}|אי?מא(?:'לה|לה)?|סבתא|מותק|מתוקה|חמודה|יקירתי|יקרה|אהובה|נשמה|כפרה|לכולם|לכולן)${END}`);
/** מילים של שיחה. הן לא מופיעות בשם של מאכל, ומי שבא מיד אחריהן יכול להיות השם */
const TALK =
  'לך|לכם|לכן|אותך|אלי?יך|עלי?יך|איתך|כאן|אני|אנחנו|הנה|זה|זו|זאת|תקשיבי|תראי|שמעי|תשמעי|תרשמי|תגידי|תיהני|הבטחתי|שלחתי|שולחת|מעבירה|מצרפת|מצורף|מצורפת|מצאתי|ניסיתי|הכנתי|עשיתי|רציתי|' +
  'אמרתי|סיפרתי|כתבתי|העתקתי|קיבלתי|דיברתי|דיברנו|נזכרתי|חשבתי|ביקשת|ביקשתי|רצית|שאלת|אמרת|אהבת|זוכרת|טעמת|אכלנו|אכלת|יצא|יצאו|היה|הייתה|היו|היא|הוא|הם|כולם|נתנה|נתן';
const TALK_WORD = new RegExp(`^(?:${TALK})$`);
const HAS_TALK = new RegExp(`(?:^|\\s)ו?(?:כ?ש)?(?:${TALK})${END}`);
const WHEN = /^(?:אתמול|היום|אמש|השבוע|בשבת|סוף|גם|את)$/;
/** כאן השם נגמר: "עוגת הגזר אז ככה", "הפשטידה כמו שאמרתי" */
const AFTER_NAME = /^(?:אז|כי|ככה|כמו|לפני|אחרי|אתמול|היום|סוף|פשוט|רק|גם|שוב|כבר|אבל|או|יש|מאוד|ממש|את|איך|מה|אם|ואז|וגם|ואת|ל[-־]?\d.*)$/;
const MAKING = /^(?:עושים|לעשות|מכינים|להכין)$/;
const DANGLING = /^(?:של|עם|על|בלי|מ|ב|ל)$/;
const LONGEST = 7;

const plain = (word: string) => word.replace(/[,.!?:;"״]+$/, '');
export const isTalk = (word: string) => TALK_WORD.test(plain(word).replace(/^ו?(?:כ?ש)?(?=.{2})/, '')) || TALK_WORD.test(plain(word));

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
  return !rest || /[?؟]$|\sו?ה?מתכון:?$/.test(text) || HAS_TALK.test(text) || rest !== text.trim().replace(FILLER, '');
}

const isDish = (word: string) => guessCategories(plain(word)) !== undefined;

/** השם מתחיל במילה from, ונמשך עד סוף המשפט או עד מילה שכבר חוזרת לשיחה */
function nameFrom(words: string[], from: number): string[] {
  const name: string[] = [];
  for (const word of words.slice(from, from + LONGEST)) {
    // אחרי "של" בא תמיד שם: "של אמא", "של מיכל" (מיכל היא גם מידה)
    if (name.length > 0 && name.at(-1) !== 'של' && (AFTER_NAME.test(word) || /^אי?מא$/.test(word) || isTalk(word) || isAmount(word) || isVerb(word) || isVerb(withoutAnd(word)))) break;
    name.push(word);
  }
  while (DANGLING.test(name.at(-1) ?? '')) name.pop();
  return name;
}

/**
 * שם שנאמר בדרך אגב: "המתכון של אמא שלי למרק שעועית", "שלחתי לך את הלזניה של מיכל", "אתמול הכנתי קציצות ברוטב".
 * חוץ מאחרי "מתכון ל..." השם חייב להתחיל במאכל מוכר, אחרת "הנה התמונות" היה נהפך למתכון.
 */
export function dishNameIn(text: string): string {
  for (const clause of text.split(/[,.!?:;()]+(?=\s|$)|\s[-–]\s/)) {
    const words = withoutHello(clause).split(/\s+/).filter(Boolean);
    const recipe = words.findIndex((w) => /^[הל]?מתכון$/.test(w));
    if (recipe >= 0) {
      const at = words.findIndex((w, i) => i > recipe && i <= recipe + 5 && /^ל[א-ת]{2,}/.test(w) && !isTalk(w) && !/^לי$/.test(w));
      if (at > 0 && (at === recipe + 1 || words[recipe + 1] === 'של')) return ['מתכון', ...nameFrom(words, at)].join(' ');
    }
    for (const [i, word] of words.entries()) {
      if (!isDish(word)) continue;
      const name = nameFrom(words, i);
      let before = i - 1;
      while (before >= 0 && WHEN.test(words[before])) before--;
      const presented = before >= 0 ? isTalk(words[before]) || MAKING.test(words[before]) : i > 0 || name.length === words.length || word.startsWith('ה');
      if (presented) return name.join(' ');
      break;
    }
  }
  return '';
}
