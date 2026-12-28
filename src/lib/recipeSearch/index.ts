export { searchCollection } from './demo';
export type { FoundRecipe } from './types';

/** חיפוש רגיל בגוגל, לכל מה שלא נמצא כאן. היא מעתיקה משם את הקישור וחוזרת */
export const googleUrl = (query: string) => `https://www.google.com/search?q=${encodeURIComponent(`מתכון ${query}`.trim())}`;
