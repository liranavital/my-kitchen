import type { Recipe } from '../types';

/**
 * "תפתיעי אותי": בחירה אקראית עם משקל – מועדפים יותר, מה שבושל לאחרונה פחות,
 * וכמעט אף פעם לא אותו מתכון פעמיים ברצף.
 */
export function surpriseWeights(recipes: Recipe[], now = Date.now(), lastPickedId?: string): number[] {
  const day = 24 * 60 * 60 * 1000;
  return recipes.map((r) => {
    let w = 1;
    if (r.favorite) w *= 2;
    if (r.lastCooked) {
      const days = (now - r.lastCooked) / day;
      if (days < 3) w *= 0.15;
      else if (days < 14) w *= 0.5;
    }
    if (r.id === lastPickedId) w *= 0.05;
    return w;
  });
}

export function pickSurprise(recipes: Recipe[], random = Math.random, now = Date.now(), lastPickedId?: string): Recipe | null {
  if (!recipes.length) return null;
  const weights = surpriseWeights(recipes, now, lastPickedId);
  const total = weights.reduce((a, b) => a + b, 0);
  let x = random() * total;
  for (let i = 0; i < recipes.length; i++) {
    x -= weights[i];
    if (x <= 0) return recipes[i];
  }
  return recipes[recipes.length - 1];
}
