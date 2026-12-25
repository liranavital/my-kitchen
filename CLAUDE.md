# המטבח של אמא: הוראות עבודה בקוד

ספר מתכונים אישי לאמא (שמה פרח). היא לא טכנית. כל החלטה נבחנת בשאלה אחת: האם זה פשוט ונעים לה.

## פקודות

```bash
npm ci              # התקנה
npm run dev         # שרת מקומי, כולל /api
npm run check       # בדיקות יחידה + בנייה. חייב להיות ירוק לפני כל commit
npm run test:e2e    # בדיקות מסך (Playwright), על הגרסה הבנויה
```

## מבנה

```
src/types.ts          מודל הנתונים (Recipe, RecipeDraft)
src/lib/              לוגיקה טהורה, בלי React. לכל קובץ יש קובץ בדיקות לידו
  recipe.ts           normalizeRecipe: השער היחיד לכל מתכון שמגיע מבחוץ
  db.ts, storage.ts   שמירה בטלפון. snapshots.ts עותק יומי, backup.ts עותק לשליחה, drafts.ts מתכון באמצע כתיבה, versions.ts מה היה כתוב במתכון קודם
  scale.ts            כמויות בעברית: פענוח, חישוב מחדש וניסוח. נשען על hebrewNumber.ts, units.ts ו-measure.ts (0.4 כוס = 6 כפות)
  ingredientName.ts   מה שם המצרך בשורה. shopping.ts, pantry.ts ו-stepIngredients.ts נשענים עליו
  portions.ts         כמה מנות בחרה ומה כבר הוציאה. cookProgress.ts באיזה שלב היא
  layers.ts           חלון פתוח הוא תחנה בהיסטוריה, כדי שחזרה תסגור אותו
  webImport.ts, pasted.ts, smartPaste.ts, paragraph.ts, shareLink.ts    כל דרכי ההבאה של מתכון
  dishName.ts, narrative.ts    שם וכמויות שנאמרו בתוך שיחה ("הבטחתי לך, הנה הפשטידה")
  search.ts           חיפוש בספר. words.ts צורות של מילה וטעויות הקלדה, meanings.ts מילים כמו "משהו מתוק"
  recipeSearch/       הממשק RecipeSearch והמימושים שלו. demo.ts גם מציע רעיונות שעוד לא בספר
  recommend.ts        "מה לבשל?". basics.ts לפי מה שיש בבית, season.ts עונות, hebcal.ts חגים, passover.ts חמץ, sky.ts זריחה ושקיעה
  timers.ts, waiting.ts    זמנים מתוך טקסט: טיימר לשלב, וכמה זמן המתכון מחכה. timerAbout.ts על מה הטיימר, ringing.ts מתי מצלצלים
  canRefresh.ts       מתי מותר לעבור לגרסה חדשה (appUpdate.ts)
  art.ts              איזה איור מתאים למתכון
src/hooks/            useRecipes (הספר), useTimers, useShoppingList, useHashRoute
src/screens/<מסך>/    כל מסך בתיקייה משלו, עם קובץ CSS משלו
src/components/       רכיבים משותפים לכמה מסכים. Rescue הוא המסך שמוצג כשמשהו נשבר. כל טקסט עם כמויות עובר ב-Words
src/styles/           tokens (צבעים וגדלים), base, components, print (מתכון על דף)
src/data/             פרופיל, מתכוני האפליקציה, משפטי היום
src/test/messages.ts  הודעות וואטסאפ לדוגמה, כמו שאנשים באמת כותבים
src/test/quickest.ts  מדידת מהירות שלא תלויה בעומס על המחשב
src/test/fixtures.ts  מתכונים קבועים לבדיקות. לא להשתמש במתכוני האפליקציה בבדיקות
server/               לוגיקת שרת טהורה, נבדקת ב-Vitest. recipeFromHtml.ts קורא מתכון מסודר (schema.org), recipeFromText.ts דף בלי סימון, לפי הכותרות שלו. pageLines.ts הופך דף לשורות, pageData.ts מתכון שמוחבא בנתונים של הדף, groups.ts שמות של חלקים, details.ts מנות וזמנים
functions/api/        מעטפת דקה ל-Cloudflare Pages Functions
e2e/                  בדיקות Playwright. audit.ts בודק ניגודיות, חיתוך וגודל כפתורים בכל מסך (layout, states)
scripts/              אייקונים (npm run icons) וצילומי מסך לדוח (npm run screenshots)
```

מסלולים (`src/hooks/useHashRoute.ts`): `/`, `/category/:id`, `/what`, `/add`, `/shopping`, `/settings`, `/recipe/:id`, `/recipe/:id/cook`, `/recipe/:id/edit`, `/new/:draftId`, `/import/:data`.

## כללי עיצוב

- עברית מלאה, מימין לשמאל. פנייה לאמא בלשון נקבה, חמה וקצרה.
- אין מילים טכניות על המסך: לא "גיבוי", "קובץ", "ייצוא", "סנכרון", "שגיאה", "לוח", "טיוטה". אומרים "עותק של הספר", "לשלוח", "לא הצלחתי", "מתכון שהתחלת".
- מתכון "יוצא מהספר" ואפשר "להחזיר" אותו. לא "נמחק", לא "ביטול", ולא "להוריד": בטלפון "להוריד" זה download.
- לכל כפתור יש מילה, לא רק סימן. היוצא מהכלל: לב על כרטיס, חזרה, וסגירה, ולהם יש `aria-label`.
- גודל טקסט רגיל: 19 פיקסלים. שום טקסט לא קטן מ-15. הכול ב-`rem`, כדי שגודל הטקסט שהיא בוחרת ישפיע על הכול.
- כפתור ראשי בגובה 60 לפחות, כל דבר שלוחצים עליו 48 לפחות.
- כל פעולה נפוצה בשתי לחיצות לכל היותר. פעולה ראשית אחת במסך.
- צבעים וגדלים רק מתוך `src/styles/tokens.css`. מצב כהה חייב להיראות טוב באותה מידה.
- אף פעם לא אומרים "נשמר" לפני שזה באמת נשמר. מחיקה תמיד ניתנת לביטול.

## כללי קוד

- TypeScript קפדני, קוד קצר וקריא, הערות בעברית שמסבירות למה ולא מה.
- לא מוסיפים תלות בלי שורה ב-`DECISIONS.md`. גרסאות מדויקות בלבד.
- לוגיקה חדשה נכנסת עם בדיקות. לא מוחקים, מדלגים או מחלישים בדיקה.
- לא מעתיקים תוכן מאתרים. מתכוני הדוגמה כתובים במיוחד לאפליקציה.
- אין מפתחות בקוד ובטלפון. מפתח חי רק במשתני הסביבה של השרת.
- לא דוחפים ל-`main` ולא עושים force push.
