import { isHeaderLine } from './scale';
import { mentions, splitIngredient } from './ingredientName';

/** אילו שורות מצרכים (כבר מחושבות לפי מנות) מוזכרות בשלב – להצגה מתחת לשלב במצב בישול */
export function ingredientsForStep(step: string, scaledIngredients: string[]): string[] {
  const seen = new Set<string>();
  return scaledIngredients.filter((line) => {
    if (isHeaderLine(line)) return false;
    const { name } = splitIngredient(line);
    if (!name || seen.has(name)) return false;
    if (mentions(step, name)) {
      seen.add(name);
      return true;
    }
    return false;
  });
}
