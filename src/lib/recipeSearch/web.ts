import type { FoundRecipe, RecipeSearch } from './types';

/** מחפש ברשת דרך השרת שלנו (functions/api/search.ts). זורק כשאין תשובה, והמסך עובר לרעיונות של האפליקציה */
export const webSearch: RecipeSearch = {
  kind: 'web',
  async search(query) {
    const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
    const data = (await res.json().catch(() => ({}))) as { results?: FoundRecipe[]; error?: string };
    if (!res.ok || !Array.isArray(data.results)) throw new Error(`search: ${data.error ?? res.status}`);
    return data.results;
  },
};
