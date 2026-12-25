/** מבין מה היא הדביקה: קישור לאתר, מתכון ששלחו מהאפליקציה, או טקסט של מתכון */
import type { RecipeDraft } from '../types';
import { guessCategories } from './guessCategory';
import { MEASURE, VERB_START } from './paragraph';
import { normalizeSource } from './recipe';
import { parseIngredient } from './scale';
import { importDataFromText } from './shareLink';
import { parseRecipeText } from './smartPaste';
import { findLink } from './webImport';

export type Pasted = { kind: 'empty' } | { kind: 'shared'; data: string } | { kind: 'link'; url: string } | { kind: 'text'; draft: RecipeDraft; /** false: אין בטקסט שום סימן למתכון, וכנראה הועתקה הודעה אחרת */ isRecipe: boolean };

export function understandPaste(text: string): Pasted {
  if (!text.trim()) return { kind: 'empty' };
  const data = importDataFromText(text);
  if (data) return { kind: 'shared', data };
  const url = findLink(text);
  const draft = draftFromText(text);
  // הודעה עם מתכון שלם וקישור בסוף: הטקסט שכבר אצלנו עדיף, והקישור נשמר כמקור
  const fullRecipe = (draft.ingredients?.length ?? 0) >= 2 && (draft.steps?.length ?? 0) >= 1;
  if (url && !fullRecipe) return { kind: 'link', url };
  return { kind: 'text', draft: url ? { ...draft, source: normalizeSource({ url }) } : draft, isRecipe: looksLikeRecipe(draft) };
}

/** מספיק סימן אחד: כמות, פועל של הכנה, או רשימה של כמה דברים */
const looksLikeRecipe = ({ ingredients = [], steps = [] }: RecipeDraft) =>
  ingredients.length >= 3 || ingredients.some((l) => MEASURE.test(l) || parseIngredient(l).qty !== null) || steps.some((s) => VERB_START.test(s));

function draftFromText(text: string): RecipeDraft {
  const { title, ingredients, steps, notes, servings, prepMinutes, cookMinutes } = parseRecipeText(text);
  return { title, ingredients, steps, notes, servings, prepMinutes, cookMinutes, categories: guessCategories(title, ingredients) };
}

/** משלים מתכון שהודבק ידנית עם מה שכן נקרא קודם מהדף. מה שהיא הדביקה תמיד מנצח */
export function withPageDetails(draft: RecipeDraft, page?: RecipeDraft): RecipeDraft {
  if (!page) return draft;
  return { ...draft, title: page.title || draft.title, image: draft.image ?? page.image, source: draft.source ?? page.source, categories: draft.categories ?? page.categories };
}
