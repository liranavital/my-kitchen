import type { FoundRecipe, RecipeSearch } from './types';

/** מחפש ברשת דרך השרת שלנו (functions/api/search.ts). זורק כשאין תשובה, והמסך עובר לרעיונות של האפליקציה */
export const webSearch: RecipeSearch = { kind: 'web', search: (query) => searchWeb(query) };

/** השרת עצמו מחכה לספק עד 8 שניות. מעבר לזה כבר לא תגיע תשובה */
export async function searchWeb(query: string, timeoutMs = 12_000): Promise<FoundRecipe[]> {
  const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: AbortSignal.timeout(timeoutMs) });
  const data = (await res.json().catch(() => ({}))) as { results?: FoundRecipe[]; error?: string };
  if (!res.ok || !Array.isArray(data.results)) throw new Error(`search: ${data.error ?? res.status}`);
  return data.results;
}
