import { PROFILE } from '../data/profile';
import type { Recipe } from '../types';
import { amountText, writtenFor } from './portions';
import { isHeaderLine, scaleIngredients, servingsFactor } from './scale';
import { hasAmount } from './stepAmounts';
import { sharedTime } from './waiting';

/** טקסט מעוצב לשיתוף ב-WhatsApp (כוכביות = הדגשה ב-WhatsApp) */
export function recipeToShareText(recipe: Recipe, servings = recipe.servings, withNotes = false): string {
  const factor = servingsFactor(recipe.servings, servings);
  const lines: string[] = [];
  lines.push(`*${recipe.title}* ${recipe.emoji ?? ''}`.trim());
  const meta: string[] = [];
  const amount = amountText(recipe, servings);
  if (amount) meta.push(`🍽️ ${amount}`);
  const time = sharedTime(recipe);
  if (time) meta.push(`⏱️ ${time}`);
  if (meta.length) lines.push(meta.join(' · '));
  lines.push('');
  if (recipe.ingredients.length) {
    lines.push('*מצרכים:*');
    for (const ing of scaleIngredients(recipe.ingredients, factor)) {
      lines.push(isHeaderLine(ing) ? `\n_${ing}_` : `• ${ing}`);
    }
    lines.push('');
  }
  if (recipe.steps.length) {
    lines.push('*אופן ההכנה:*');
    // בתוך ההכנה הכמויות נשארות כמו שנכתבו. מי שמקבלת את המתכון לא רואה את האפליקציה שמסבירה את זה
    if (factor !== 1 && recipe.steps.some((s) => hasAmount(s, recipe.ingredients))) lines.push(`_כמויות שכתובות כאן, בתוך ההכנה, הן ${writtenFor(recipe)}._`);
    recipe.steps.forEach((s, i) => lines.push(`${i + 1}. ${s}`));
    lines.push('');
  }
  if (withNotes && recipe.notes.trim()) {
    lines.push(`💛 *טיפ ממני:* ${recipe.notes.trim()}`);
    lines.push('');
  }
  if (recipe.source) {
    lines.push(`המתכון המקורי: ${recipe.source.url}`);
    lines.push('');
  }
  lines.push(`נשלח באהבה מהמטבח של ${PROFILE.name} ❤️`);
  return lines.join('\n');
}

/** למי שגם לה יש את הספר: משפט אחד שמסביר מה הקישור הארוך הזה */
export const recipeLinkText = (recipe: Pick<Recipe, 'title'>, link: string) => `שלחתי לך מתכון לספר שלך: *${recipe.title}*\nלוחצים על הקישור, והוא נכנס לספר:\n${link}`;

/** התמונה עצמה, מוכנה לשליחה. null כשאין תמונה, או כשהטלפון לא יודע לשלוח תמונות מכאן */
export function photoToSend({ title, image }: Pick<Recipe, 'title' | 'image'>): ShareData | null {
  const [, type, ending, data] = image?.match(/^data:(image\/(\w+));base64,(.+)$/) ?? [];
  if (!data) return null;
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  const parcel = { files: [new File([bytes], `${title.replace(/[\\/:*?"<>|]+/g, ' ').trim()}.${ending === 'jpeg' ? 'jpg' : ending}`, { type })] };
  return navigator.canShare?.(parcel) ? parcel : null;
}

export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
