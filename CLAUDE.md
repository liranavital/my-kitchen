# המטבח של אמא: הוראות עבודה בקוד

ספר מתכונים אישי לאמא (שמה פרח). היא לא טכנית. כל החלטה נבחנת בשאלה אחת: האם זה פשוט ונעים לה.

## פקודות

```bash
npm ci              # התקנה
npm run dev         # שרת מקומי, כולל /api
npm run check       # ESLint + בדיקות יחידה + בנייה. חייב להיות ירוק לפני כל commit
npm run test:e2e    # בדיקות מסך (Playwright), על הגרסה הבנויה, ב-Chromium וב-WebKit
npm run test:sites  # ייבוא מ-61 דפים של אתרים אמיתיים. לא ב-CI. להריץ אחרי כל שינוי בקריאת דפים
```

## מבנה

```
src/types.ts          מודל הנתונים (Recipe, RecipeDraft)
src/lib/              לוגיקה טהורה, בלי React. כמעט לכל קובץ יש קובץ בדיקות לידו
  recipe.ts           normalizeRecipe: השער היחיד לכל מתכון שמגיע מבחוץ. guessCategory.ts מציע לו סוג לפי השם
  db.ts, storage.ts   שמירה בטלפון. snapshots.ts עותק יומי, backup.ts עותק לשליחה, drafts.ts מתכון באמצע כתיבה, versions.ts מה היה כתוב במתכון קודם
  scale.ts            כמויות בעברית: פענוח, חישוב מחדש וניסוח. נשען על hebrewNumber.ts, units.ts ו-measure.ts (0.4 כוס = 6 כפות)
  ingredientName.ts   מה שם המצרך בשורה. shopping.ts, pantry.ts ו-stepIngredients.ts נשענים עליו
  steps.ts            שלבי ההכנה, עם הכותרת של כל חלק. stepAmounts.ts כמויות שכתובות בתוך שלב, ולכן לא משתנות עם המנות
  portions.ts         כמה מנות בחרה ומה כבר הוציאה. cookProgress.ts באיזה שלב היא, voice.ts פקודות בקול בזמן הבישול
  cooked.ts           מתי בישלה וכמה פעמים. milestones.ts מילים למספר עגול של ארוחות, celebrate.ts הפרחים על המסך
  layers.ts           חלון פתוח הוא תחנה בהיסטוריה, כדי שחזרה תסגור אותו
  webImport.ts, pasted.ts, smartPaste.ts, paragraph.ts, shareLink.ts    כל דרכי ההבאה של מתכון
  scanClient.ts       מתכון מצילום, דרך /api/scan. image.ts מקטין תמונה לפני שמירה
  share.ts            מתכון כהודעת וואטסאפ. shareTarget.ts קישור ששותף לאפליקציה מכרום באנדרואיד
  dishName.ts, narrative.ts    שם וכמויות שנאמרו בתוך שיחה ("הבטחתי לך, הנה הפשטידה")
  search.ts           חיפוש בספר. normalize.ts אותה צורה לכל טקסט (בלי ניקוד ואותיות סופיות), words.ts צורות של מילה וטעויות הקלדה, meanings.ts מילים כמו "משהו מתוק"
  recipeSearch/       רעיונות מתוך מתכוני האפליקציה: חיפוש, ומה להציע שעוד לא בספר (demo.ts)
  recommend.ts        "מה לבשל?". basics.ts לפי מה שיש בבית, season.ts עונות, hebcal.ts חגים, passover.ts חמץ, sky.ts זריחה ושקיעה
  timers.ts, waiting.ts    זמנים מתוך טקסט: טיימר לשלב, וכמה זמן המתכון מחכה. timerAbout.ts על מה הטיימר, ringing.ts מתי מצלצלים
  canRefresh.ts       מתי מותר לעבור לגרסה חדשה (appUpdate.ts). away.ts בורר תמונות או שליחה פתוחים מעל הספר
  logbook.ts          יומן בטלפון: ימי שימוש ותקלות, בלי שום מילה מהספר. נשלח רק בלחיצה שלה, מההגדרות
  importTypes.ts      מה שעובר בין הטלפון ל-/api/import
  prefs.ts            גודל האותיות שבחרה. install.ts כפתור ההתקנה באנדרואיד
  art.ts              איזה איור מתאים למתכון. text.ts שמספר לא יישבר בין שורות
src/hooks/            useRecipes (הספר), useTimers, useShoppingList, useHashRoute (המסלולים)
  useRemoved.ts       מה יצא מהספר ואפשר להחזיר. useBringBack.ts מחזיר גרסה קודמת של מתכון
  useSessionState.ts  ערך שנשאר כשעוברים מסך וחוזרים. useNow.ts "עכשיו" שמתעדכן
  useNear.ts          מתי תמונה קרובה מספיק למסך כדי לטעון אותה
  useVoice.ts         הקשבה והקראה. useWakeLock.ts המסך לא נכבה בזמן הבישול
src/screens/<מסך>/    כל מסך בתיקייה משלו, עם קובץ CSS משלו
src/components/       רכיבים משותפים לכמה מסכים. Rescue הוא המסך שמוצג כשמשהו נשבר, ואפשר לשלוח ממנו עותק של הספר. כל טקסט עם כמויות עובר ב-Words
src/styles/           tokens (צבעים וגדלים), base, components, effects (הפרח והמעברים בין מסכים), print (מתכון על דף)
src/data/             פרופיל, מתכוני האפליקציה, משפטי היום
src/test/messages.ts  הודעות וואטסאפ לדוגמה, כמו שאנשים באמת כותבים
src/test/quickest.ts  מדידת מהירות שלא תלויה בעומס על המחשב
src/test/fixtures.ts  מתכונים קבועים לבדיקות. לא להשתמש במתכוני האפליקציה בבדיקות
src/test/phone.ts     טלפון מדומה לבדיקות שמירה
server/               לוגיקת שרת טהורה, נבדקת ב-Vitest
  importRecipe.ts     מתכון מכתובת של אתר. safeFetch.ts הפנייה לאתר, וכל הזהירות שבה
  recipeFromHtml.ts   קורא מתכון מסודר (schema.org). fields.ts זמנים ומנות מהשדות שלו, groups.ts שמות של חלקים
  recipeFromText.ts   דף בלי סימון, לפי הכותרות שלו. details.ts מנות וזמנים שכתובים בטקסט
  pageLines.ts        הופך דף לשורות, על בסיס html.ts. pageData.ts מתכון שמוחבא בנתונים של הדף
  scanRecipe.ts       מתכון מצילום, עם Claude. claude.ts מה מותר לקבל מתשובה של המודל
  pageWithClaude.ts   דף שהקוד לא בטוח בו, עם Claude Haiku. כבוי עד IMPORT_WITH_CLAUDE=on. כל שורה נבדקת מול הדף
  http.ts             תשובות ובדיקת מקור לפונקציות. devApi.ts מריץ אותן גם ב-npm run dev
  pagesHeaders.ts     שולח את הכותרות מ-public/_headers גם ב-npm run preview ובבדיקות המסך
  pages.fixtures.ts, pagesSeen.fixtures.ts    דפים לדוגמה, במבנים של אתרים אמיתיים. הכול הומצא כאן
sites/                npm run test:sites. pages.json כתובות, שמות מצרכים וכמויות שנקראו מהדף בעין. compare.ts משווה בלי הקוד שלנו
functions/api/        מעטפת דקה ל-Cloudflare Pages Functions
e2e/                  בדיקות Playwright. audit.ts בודק ניגודיות, חיתוך וגודל כפתורים בכל מסך (layout, states)
.claude/hooks/        חוסם עצירת תהליכים לפי שם: המחשב משותף עם פרויקט אחר
docs/                 roadmap.json מה נשאר, feedback.md מה אמא אמרה, mom-test.md איך שואלים אותה, RELEASE.md הוצאת גרסה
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
- לא דוחפים ל-`main` ולא עושים force push. `main` הוא האתר של אמא וכל מיזוג מגיע אליה, ולכן כל PR נבדק באייפון בתצוגה המקדימה שלו לפני המיזוג (docs/RELEASE.md).
