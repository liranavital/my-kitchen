# מחקר UX – המטבח של אמא

סקירה של אפליקציות מתכונים מובילות ושל הנחיות עיצוב למשתמשים מבוגרים, והמסקנות שיושמו באפליקציה.
נערך בדצמבר 2026. רוב המקורות הם ביקורות, דפי חנות ומקרי בוחן – כלומר תיאורי מוצר ולא מחקרי שימושיות מבוקרים – ולכן הם מכוונים ולא מוכיחים.

## מה למדנו מאפליקציות בתחום

| אפליקציה | מה עושה טוב | מה לקחנו |
|---|---|---|
| **Mela** | מצב בישול שמציג שלב אחד בכל פעם בגופן גדול, מחליקים בין שלבים | תצוגת "שלב-שלב" עם החלקה |
| **Crouton** | זמנים בטקסט הופכים לטיימר; טיימרים נשארים גלויים בכל האפליקציה; לחיצה על מצרך בתוך שלב מציגה את הכמות | פס טיימרים גלובלי; "🧺 בשלב הזה" עם הכמויות המחושבות |
| **Paprika** | זיהוי זמנים, כמה טיימרים במקביל, הוספת כל המצרכים לרשימת קניות בנגיעה, שינוי כמויות | כבר היה; נוספה רשימת קניות |
| **Plan to Eat** | איחוד פריטים זהים (אותו שם + יחידה) ממתכונים שונים, עם מקור לכל פריט; לא מאחד יחידות שאינן תואמות | איחוד לפי שם + יחידה, יחיד/רבים, והצגת המתכונים שתרמו |
| **Grocery / GroceryZen** | מיון לפי מחלקות בסופר | חלוקה אוטומטית ל-6 מחלקות לפי מילות מפתח בעברית |
| **Household Groceries** | מסמנים אילו מצרכים צריך לפני ההוספה | חלון "מה צריך לקנות?" – מורידים את מה שיש בבית |
| **Hearth / Reci** (שימור מתכוני משפחה) | שיוך כל מתכון לבן המשפחה שלו, סיפור ליד המתכון | שדות "של מי המתכון" ו"הסיפור של המתכון" |
| **Mela** | הדפסה / PDF | כרטיס מתכון נקי להדפסה |

מקרי בוחן של מצבי בישול (Savr ועוד) חזרו על כמה לקחים:
- **כפתור הכניסה למצב בישול חייב להיות בולט** – משתמשים פספסו כפתורים שנבלעו בעיצוב. (אצלנו: כפתור גדול "מתחילים לבשל!")
- **ידיים מלוכלכות הן כאב אמיתי** – משתתפים סיפרו שהם שוטפים ידיים שוב ושוב כדי לגעת בטלפון. מכאן השליטה הקולית.
- **להסביר את המצב בפעם הראשונה** – הוספנו טיפ חד-פעמי.
- **אייקונים לבד מבלבלים** – כל כפתור אצלנו כולל גם מילה, לא רק אייקון.
- **הקול לא מחליף את הטקסט** – הטקסט נשאר גדול על המסך גם כשמקריאים.
- **תצוגה לאורך (portrait)** – המשתמשים העדיפו לא לסובב את הטלפון.

## הנחיות למשתמשים מבוגרים

- טקסט גוף של 16px לפחות, **ולאפשר להגדיל** – זה הפתרון הטוב ביותר. (אצלנו: גוף 18px ובחירה בין רגיל / גדול / גדול מאוד)
- מטרות מגע של 44×44 לפחות, וגדולות יותר למבוגרים, עם רווח ביניהן. (אצלנו: 46–64px)
- ניגודיות WCAG: לפחות 4.5:1 לטקסט רגיל ו-3:1 לטקסט גדול ולרכיבים, עדיף מעבר למינימום.

**בדיקת ניגודיות שבוצעה** – נמצאו ותוקנו:

| צבע | לפני | אחרי |
|---|---|---|
| טקסט לבן על כפתור טרקוטה | 4.2:1 ❌ | 5.0:1 ✓ (`#b0542f`) |
| טקסט לבן על כפתור זהב | 2.4:1 ❌ | טקסט כהה על זהב 6.6:1 ✓ |
| טקסט לבן על כפתור WhatsApp | 2.0:1 ❌ | 5.0:1 ✓ (ירוק כהה `#1b7f4a`) |
| טקסט משני על שמנת | 4.6:1 | 6.0:1 ✓ |
| לבן על ירוק זית (צ'יפ פעיל) | 4.7:1 | 5.7:1 ✓ |

## מגבלות טכניות שנבדקו

- **זיהוי דיבור בעברית (Web Speech API)**: נתמך בכרום עם `he-IL`, אבל דורש אינטרנט (הזיהוי נעשה בשרת) ואישור מיקרופון. בספארי התמיכה חלקית. לכן הכפתור מוצג רק כשיש תמיכה, ושגיאת הרשאה/רשת מכבה אותו עם הסבר.
- **הקראה (speechSynthesis)**: קול עברי קיים ב-iOS מאז iOS 8; באנדרואיד תלוי במכשיר. מחפשים קול `he` ואם אין – מנסים עם `lang="he-IL"`.
- **טיימר ברקע ב-iOS**: PWA לא יכולה להפעיל התראה מקומית כשהאפליקציה סגורה או המסך נעול. לכן: הטיימרים עובדים כשהאפליקציה פתוחה, מצב הבישול שומר על מסך דלוק, הזמן שנותר מופיע בכותרת הלשונית, והטיימרים נשמרים לפי שעת סיום – כך שהם נכונים גם אחרי מעבר אפליקציה.

## מה יושם

1. **מצב בישול "שלב-שלב"** – שלב אחד בגופן גדול, החלקה (ימינה = הבא, כמו דפדוף בספר עברי), חיצים, נקודות התקדמות, ומעבר לתצוגת "כל השלבים".
2. **"🧺 בשלב הזה"** – המצרכים שמוזכרים בשלב, עם הכמות לפי מספר המנות שנבחר (מזהה אותיות שימוש: "והבצל", "בשמן"; ויחיד/רבים).
3. **שליטה קולית** – "הבא", "הקודם", "שוב", "טיימר", "עצור", "מצרכים", לפי מילים שלמות.
4. **הקראה בקול** של כל שלב.
5. **פס טיימרים גלובלי** – ממשיך לרוץ בכל מסך, עם פס התקדמות, לחיצה חוזרת למתכון, והזמן בכותרת הלשונית.
6. **רשימת קניות** – הוספה מהמתכון (עם בחירה), איחוד כפילויות, מחלקות בסופר, סימון, שליחה ב-WhatsApp.
7. **מורשת משפחתית** – "המתכון של…" וסיפור המתכון.
8. **יומן בישולים** – "בישלתי את זה היום!", "בושל 3 פעמים · לאחרונה אתמול", ושורת "בישלת לאחרונה" בבית.
9. **נגישות** – גודל טקסט מתכוונן ותיקוני ניגודיות.
10. **הדפסה** – כרטיס מתכון נקי.

## מה לא יושם (ולמה)

- **סריקת מתכון בכתב יד (OCR/AI)** – דורש שירות חיצוני או מודל כבד; לא מתאים לאפליקציה אופליין בלי שרת. מועמד טוב להמשך.
- **ייבוא מתכון מקישור לאתר** – דפדפן לא יכול לקרוא אתרים אחרים בלי שרת מתווך (CORS). "הדבקה חכמה" מכסה את רוב המקרים.
- **תכנון ארוחות שבועי** – מוסיף מורכבות; ספר מתכונים אישי לא צריך את זה בשלב הזה.
- **התראות טיימר ברקע ב-iOS** – אינו אפשרי ב-PWA (ראו מגבלות).

## מקורות

- Paprika: [App Store](https://apps.apple.com/us/app/-/id1303222868), [Anders Norén](https://andersnoren.se/gear/software/paprika-recipe-manager-review/), [WhistleOut](https://www.whistleout.com/CellPhones/Apps/paprika-app-review), [Popular Science](https://www.popsci.com/diy/recipe-apps/)
- Mela: [MacStories](https://www.macstories.net/reviews/mela-an-elegant-and-innovative-recipe-and-cooking-app-for-iphone-ipad-and-mac/), [App Store](https://apps.apple.com/app/id1548466041)
- Crouton: [MacStories](https://www.macstories.net/reviews/crouton-review-an-elegant-modern-recipe-manager-and-cooking-aid/), [App Store](https://apps.apple.com/app/id1461650987), [screensdesign](https://screensdesign.com/showcase/crouton-recipe-manager)
- רשימות קניות: [Plan to Eat](https://learn.plantoeat.com/help/sort-group-and-combine-items-on-your-shopping-list), [Grocery – Smart Shopping List](https://apps.apple.com/au/app/id1195676848?l=en-au), [Household Groceries](https://apps.apple.com/app/id6822033278)
- מתכוני משפחה: [Hearth](https://apps.apple.com/us/app/-/id6760669727), [Reci](https://apps.apple.com/app/id6760669811)
- מקרי בוחן: [Savr – Tracy Nguyen](https://nguyentracy.medium.com/savr-recipes-creating-a-better-cooking-experience-for-at-home-chefs-on-chosen-recipes-144d743714de), [Recipe App Case Study](https://tiradora.medium.com/a-recipe-app-case-study-3b0bdcaf4834), [Hands-free cooking assistant](https://medium.com/design-studio-iit-roorkee/a-hands-free-cooking-assistant-daa2fec255d)
- משתמשים מבוגרים: [uxdesign.cc](https://uxdesign.cc/a-guide-to-interface-design-for-older-adults-31109468d46d), [Smashing Magazine](https://www.smashingmagazine.com/2015/02/designing-digital-technology-for-the-elderly/), [Toptal](https://www.toptal.com/designers/ui/ui-design-for-older-adults), [arXiv](https://arxiv.org/html/2504.12690v1), [JMIR mHealth](https://mhealth.jmir.org/2023/1/e43186/PDF)
- Web Speech: [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API), [Chrome Developers](https://developer.chrome.com/blog/voice-driven-web-apps-introduction-to-the-web-speech-api?hl=en), [caniuse](https://caniuse.com/speech-recognition), [Use Your Loaf – iOS Hebrew TTS](https://useyourloaf.com/blog/ios-8-adds-hebrew-speech-synthesis/), [Readium](https://readium.org/speech/docs/WebSpeech.html)
- PWA ב-iOS: [Apple Developer Forums](https://developer.apple.com/forums/thread/735402), [bswen](https://docs.bswen.com/blog/2026-03-12-safari-pwa-limitations-ios)

---

# סבב 2 – עיצוב מודרני לאייפון ופיצ'רים חכמים

נערך בדצמבר 2026. המטרה: שהאפליקציה תרגיש כמו אפליקציית אייפון של היום, ושיהיו בה כמה רגעים "חכמים" שאין באפליקציות אחרות.

## מה למדנו

**שפת העיצוב של iOS 26 (Liquid Glass)**
- "זכוכית" שקופה שייכת **רק לשכבת הניווט** – סרגל לשוניות, פס עליון, כפתורים צפים – ולא לתוכן עצמו (כרטיסים, רשימות, תמונות).
- סרגל הלשוניות צף כ"קפסולה" מעל התוכן; גיליונות תחתונים צפים מהקצוות עם פינות מעוגלות מאוד.
- כותרת גדולה בראש המסך שמתכווצת לפס עליון כשגוללים.

**אפליקציית רשת באייפון (PWA)**
- מ-iOS 26 כל אתר שמוסיפים למסך הבית נפתח כאפליקציה. אין כפתור התקנה אוטומטי – צריך להסביר "שיתוף ← הוסף למסך הבית".
- `apple-touch-startup-image` קובע את מסך הפתיחה; בלעדיו נראה מסך לבן.
- **אין רטט לאתרים באייפון** (Vibration API לא נתמך רשמית) – לכן התראת טיימר חייבת להיות חזותית ובולטת.
- **Web Audio מושתק במתג השקט** – מ-iOS 17 אפשר `navigator.audioSession.type = "playback"` כדי שהצלצול יישמע.
- טיימר לא יכול להתריע כשהאפליקציה סגורה או המסך נעול (מגבלת iOS) – מצב בישול שומר על מסך דלוק.

**פיצ'רים בשוק**
- "מה יש לי במקרר" הוא הפיצ'ר המדובר של 2026 – רובם עם סריקת מקרר ב-AI ומינוי. הפער: מתכנני ארוחות לא יודעים להציע מתכון ממה שנשאר בבית.
- מיקרו-אינטראקציות טובות **מתקשרות משהו** (מצב השתנה, פעולה התקבלה, טעינה) – לא אנימציה לשם אנימציה.

## מה יושם

| תובנה | יישום |
|---|---|
| זכוכית רק בניווט | סרגל לשוניות צף, פס עליון שהופך לזכוכית בגלילה, כפתורי זכוכית מעל תמונת המתכון. הכרטיסים והתוכן – מוצקים |
| כותרות גדולות | כותרת גדולה בכל מסך ראשי, שמתכווצת לפס עליון בגלילה |
| ניווט של אפליקציה | 4 לשוניות: מתכונים · מה יש לי? · קניות · הספר שלי. מעברים מונפשים בין מסכים (View Transitions, ספארי 18) – קדימה משמאל וחזרה מימין, כמו ב-RTL |
| גיליונות iOS | גיליונות צפים עם ידית, סגירה בהחלקה למטה |
| מצב כהה | כל הצבעים דרך משתנים; פלטה כהה וחמה שמתחלפת אוטומטית לפי הגדרת האייפון (למטבח בערב) |
| גופן מערכת | באייפון הטקסט ב-SF Hebrew (הגופן של iOS), הכותרות ב-Frank Ruhl Libre בשביל החום |
| אין רטט באייפון | התראת "הזמן נגמר!" על כל המסך + צלצול גם במתג שקט |
| מסך פתיחה | 9 מסכי פתיחה בגדלים של כל האייפונים הנוכחיים |
| **לוח שנה עברי** (ייחודי) | בלי אינטרנט: מזהה חגים ושבת לפי הלוח העברי. כרטיס "חנוכה בעוד 5 ימים 🕎" עם המתכונים המתאימים, ו"שבת שלום" מיום רביעי. אפשר לתייג מתכון לחגים |
| **מה יש לי במקרר?** | מסמנים מה יש בבית ומקבלים מתכונים מהספר, עם אחוז התאמה ו"חסר: …" – והחוסרים לרשימת הקניות בלחיצה. בלי מצלמה, בלי מינוי |
| **תפתיעי אותי** | "מה מבשלים היום?" – הגרלה עם אנימציה קצרה; מעדיפה מועדפים ומדלגת על מה שבושל לאחרונה |
| **מתכון כקישור משפחתי** (ייחודי) | בשיתוף ב-WhatsApp מצורף קישור שכל המתכון דחוס בתוכו. מי שמקבל לוחץ – והמתכון נכנס לספר שלו. בלי שרת ובלי הרשמה |
| מיקרו-אינטראקציות | לחיצה "קופצת" (scale), לב שפועם, נקודות התקדמות שמתארכות, טבעת התאמה במקרר |

## מקורות (סבב 2)

- iOS 26 / Liquid Glass: [Learn UI Design – iOS 26 guidelines](https://www.learnui.design/blog/ios-design-guidelines-templates.html), [Bitrig – Liquid Glass best practices](https://bitrig.com/blog/liquid-glass-best-practices), [LiquidGlassReference](https://github.com/conorluddy/LiquidGlassReference)
- PWA באייפון: [progressivewebapps.com – iOS Safari](https://progressivewebapps.com/platforms/ios-safari/), [MagicBell – PWA iOS limitations 2026](https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide), [DEV – Add to Home Screen on iOS](https://dev.to/driftstack/add-to-home-screen-on-ios-safari-what-beforeinstallprompt-will-not-tell-you-3ljj), [The State of PWAs in 2026](https://progressivewebapps.com/blog/the-state-of-progressive-web-apps-in-2026/)
- צליל ורטט באייפון: [unmute-ios-audio](https://www.github.com/feross/unmute-ios-audio), [WebKit bug 237322](https://auto-bugs.webkit.org/show_bug.cgi?id=237322), [web-haptics browser support](https://www.mintlify.com/lochie/web-haptics/advanced/browser-support), [MDN BCD issue 29166](https://github.com/mdn/browser-compat-data/issues/29166)
- לוח עברי ב-Intl: [caniuse – calendar option](https://caniuse.com/mdn-javascript_builtins_intl_datetimeformat_datetimeformat_options_parameter_options_calendar_parameter), [Chrome – global calendar systems](https://developer.chrome.com/docs/modern-web-guidance/guides/js/support-global-calendar-systems)
- פיצ'רים בשוק: [Cheffify – cook with what you have](https://cheffify.com/compare/best-apps-cook-with-what-you-have.html), [Pluck – best recipe apps 2026](https://pluckrecipes.com/best-recipe-app/), [Recipy – best food apps 2026](https://recipyapp.com/blog/best-food-apps-2026)
- מיקרו-אינטראקציות: [MobiLoud – micro-interactions](https://www.mobiloud.com/blog/micro-interactions-mobile-apps)
