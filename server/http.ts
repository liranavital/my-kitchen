/** עזרים משותפים לפונקציות שב-functions/api */

export const json = (data: unknown, status = 200, cache = 'no-store') =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache, 'x-content-type-options': 'nosniff' },
  });

/**
 * האם הבקשה הגיעה מהאפליקציה עצמה. בלי זה כל אתר היה יכול להשתמש בפונקציות שלנו (ובמכסה של החיפוש) דרך הדפדפן של המבקרים בו.
 * כתובת שהוקלדה ישירות (none) ודפדפנים ישנים שלא שולחים את הכותרת מותרים.
 */
export function fromOurApp(request: Request): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin' && site !== 'none') return false;
  const origin = request.headers.get('origin');
  return !origin || origin === new URL(request.url).origin;
}
