/** מבין מה היא הדביקה: קישור לאתר, מתכון ששלחו מהאפליקציה, או טקסט של מתכון */
import type { RecipeDraft } from '../types';
import { guessCategories } from './guessCategory';
import { amountsInSteps } from './narrative';
import { hasMeasure, isAmount, quantityIn, VERB_START } from './paragraph';
import { normalizeSource } from './recipe';
import { importDataFromText } from './shareLink';
import { parseRecipeText, splitRecipes } from './smartPaste';
import { findLink } from './webImport';

export interface PastedText {
  kind: 'text';
  draft: RecipeDraft;
  /** מתכונים נוספים שהיו באותה הודעה */
  more: RecipeDraft[];
  /** false: אין בטקסט שום סימן למתכון, וכנראה הועתקה הודעה אחרת */
  isRecipe: boolean;
  /** רשימת המצרכים נאספה מתוך ההסבר, או קצרה מדי, ולכן צריך לומר לה לבדוק אותה */
  unsure: boolean;
}
export type Pasted = { kind: 'empty' } | { kind: 'shared'; data: string } | { kind: 'link'; url: string } | PastedText;

export function understandPaste(text: string): Pasted {
  if (!text.trim()) return { kind: 'empty' };
  const data = importDataFromText(text);
  if (data) return { kind: 'shared', data };
  const url = findLink(text);
  const [first, ...rest] = splitRecipes(text).map(draftFromText);
  const { draft, unsure, isRecipe } = first;
  // הודעה עם מתכון שלם וקישור בסוף: הטקסט שכבר אצלנו עדיף, והקישור נשמר כמקור
  const fullRecipe = (draft.ingredients?.length ?? 0) >= 2 && (draft.steps?.length ?? 0) >= 1;
  if (url && !fullRecipe) return { kind: 'link', url };
  return { kind: 'text', draft: url ? { ...draft, source: normalizeSource({ url }) } : draft, more: rest.map((r) => r.draft), isRecipe, unsure };
}

/** מספיק סימן אחד: כמות, פועל של הכנה, או רשימה של כמה דברים */
const looksLikeRecipe = (ingredients: string[], steps: string[]) =>
  ingredients.length >= 3 || ingredients.some((l) => hasMeasure(l) || quantityIn(l) !== null) || steps.some((s) => VERB_START.test(s));

function draftFromText(text: string) {
  const { listed, said, ...parsed } = parseRecipeText(text);
  const isRecipe = looksLikeRecipe(parsed.ingredients, parsed.steps);
  // רשימה עם כותרת היא מה שהכותבת התכוונה אליו. בלי כותרת, חלק מהמצרכים נאמרים רק תוך כדי ההסבר
  const inSteps = listed || !isRecipe ? [] : amountsInSteps(parsed.steps, parsed.ingredients);
  const ingredients = [...parsed.ingredients, ...inSteps];
  const draft: RecipeDraft = { ...parsed, ingredients, categories: guessCategories(parsed.title, ingredients) };
  // "שקשוקה 3 ביצים": אולי זה השם, ואולי מצרך שנשאר בתוכו
  const missed = amountsInSteps(said, ingredients).length > 0 || parsed.title.split(' ').some((w, i, all) => isAmount(w) && /^(?!מצרכים|מרכיבים)[א-ת]/.test(all[i + 1] ?? ''));
  return { draft, isRecipe, unsure: missed || (!listed && (inSteps.length > 0 || ingredients.length < 3)) };
}

/**
 * מה לומר כשהמתכון נפתח בטופס. "מילאתי בשבילך" רק כשבאמת הכול שם:
 * היא סומכת על המשפט הזה, ומצרך שחסר יחסר לה גם בקניות.
 */
export function whatToCheck(draft: RecipeDraft, { unsure = false, more = 0 } = {}): string {
  if (more > 0) return `היו כאן ${more === 1 ? 'שני' : more + 1} מתכונים. זה הראשון, ו${more === 1 ? 'השני מחכה' : 'השאר מחכים'} לך ב"הוספה".`;
  const count = draft.ingredients?.length ?? 0;
  const missing = [!draft.title && 'את השם', !count && 'את המצרכים', !draft.steps?.length && 'את ההכנה'].filter((m) => m !== false);
  const last = missing.pop();
  if (last) return `כתבתי מה שהבנתי. נשאר להשלים ${missing.length > 0 ? `${missing.join(', ')} ו${last}` : last}.`;
  return unsure ? 'כתבתי מה שהבנתי. כדאי לבדוק שלא חסר שום מצרך.' : 'מילאתי בשבילך. כדאי לעבור ולבדוק.';
}

/** משלים מתכון שהודבק ידנית עם מה שכן נקרא קודם מהדף. מה שהיא הדביקה תמיד מנצח */
export function withPageDetails(draft: RecipeDraft, page?: RecipeDraft): RecipeDraft {
  if (!page) return draft;
  return { ...draft, title: page.title || draft.title, image: draft.image ?? page.image, source: draft.source ?? page.source, categories: draft.categories ?? page.categories };
}
