import type { Recipe } from '../types';
import { isHeaderLine, scaleIngredients } from './scale';
import { formatMinutes } from './timers';

/** טקסט מעוצב לשיתוף ב-WhatsApp (כוכביות = הדגשה ב-WhatsApp) */
export function recipeToShareText(recipe: Recipe, servings = recipe.servings): string {
  const factor = recipe.servings > 0 ? servings / recipe.servings : 1;
  const lines: string[] = [];
  lines.push(`*${recipe.title}* ${recipe.emoji ?? ''}`.trim());
  const meta: string[] = [];
  if (servings) meta.push(`🍽️ ${servings} מנות`);
  const total = (recipe.prepMinutes || 0) + (recipe.cookMinutes || 0);
  if (total) meta.push(`⏱️ ${formatMinutes(total)}`);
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
    recipe.steps.forEach((s, i) => lines.push(`${i + 1}. ${s}`));
    lines.push('');
  }
  if (recipe.notes.trim()) {
    lines.push(`💛 *טיפ ממני:* ${recipe.notes.trim()}`);
    lines.push('');
  }
  if (recipe.source) {
    lines.push(`המתכון המקורי: ${recipe.source.url}`);
    lines.push('');
  }
  lines.push('נשלח באהבה מ"המטבח של אמא" ❤️');
  return lines.join('\n');
}

/** למי שגם לה יש את הספר: משפט אחד שמסביר מה הקישור הארוך הזה */
export const recipeLinkText = (recipe: Pick<Recipe, 'title'>, link: string) => `שלחתי לך מתכון לספר שלך: *${recipe.title}*\nלוחצים על הקישור, והוא נכנס לספר:\n${link}`;

export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
