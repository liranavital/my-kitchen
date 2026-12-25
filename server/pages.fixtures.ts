/**
 * דפים לדוגמה, במבנים שבהם אתרי מתכונים באמת בנויים: תוספים של וורדפרס, בלוגים, אתרים ותיקים, פורטלים.
 * כל המתכונים, השמות והאתרים הומצאו כאן. שום טקסט לא הועתק מאתר.
 */
export interface Want {
  title: string;
  ingredients: string[];
  steps: string[];
  servings?: number;
  prepMinutes?: number;
  cookMinutes?: number;
  notes?: string;
  guessed?: true;
}

export interface PageCase {
  name: string;
  html: string;
  /** null: זה לא דף של מתכון, או שאי אפשר לסמוך על מה שקראנו */
  want: Want | null;
}

/* ---------- אבני בניין ---------- */

const json = (data: unknown) => JSON.stringify(data).replace(/<\//g, '<\\/');
export const ld = (data: unknown, attrs = '') => `<script type="application/ld+json"${attrs}>${typeof data === 'string' ? data : json(data)}</script>`;
export const li = (items: string[], attrs = '') => items.map((t) => `<li${attrs}>${t}</li>`).join('\n');
export const p = (items: string[], attrs = '') => items.map((t) => `<p${attrs}>${t}</p>`).join('\n');

export const doc = (title: string, body: string, head = '') =>
  `<!DOCTYPE html><html dir="rtl" lang="he-IL"><head><meta charset="UTF-8"><title>${title}</title><meta name="viewport" content="width=device-width">${head}
<style>.a{color:red} li > p{margin:0}</style><script>window.dataLayer=window.dataLayer||[];if(1<2){dataLayer.push({"a":"<li>2 כוסות פרסומת</li>"})}</script></head><body class="single has-sidebar">${body}</body></html>`;

const MENU = `<div class="site-header"><a href="/">דף הבית</a><div class="menu"><ul><li><a href="/c/1">מתכונים</a><ul class="sub-menu"><li><a href="/c/2">עוגות</a></li><li><a href="/c/3">מרקים</a></li></ul></li><li><a href="/about">אודות</a></li><li><a href="/contact">צור קשר</a></li></ul></div></div>`;
const SHARE = `<div class="share"><a href="#">פייסבוק</a><a href="#">ווטסאפ</a><a href="#">הדפסה</a></div>`;
const COMMENTS = `<div id="comments" class="comments-area"><h2 class="comments-title">2 תגובות</h2><ol class="comment-list"><li><cite>רינה</cite> <a href="#">3 בינואר 2024 בשעה 10:15</a><p>הכנתי עם 3 כוסות קמח ויצא מושלם</p><a>הגב</a></li><li><cite>יוסי</cite><p>אפשר להחליף 100 גרם חמאה בשמן?</p></li></ol><h3>כתיבת תגובה</h3><form><p>האימייל לא יוצג באתר.</p><textarea></textarea></form></div>`;
const RELATED = `<div class="related"><h3>מתכונים דומים</h3><ul><li><a>עוגת גזר</a></li><li><a>עוגת תפוחים</a></li><li><a>לחם בננות</a></li><li><a>עוגיות טחינה</a></li></ul></div>`;
const SIDEBAR = `<div class="sidebar"><h4>הנצפים ביותר</h4><ul><li><a>קציצות ב-20 דקות</a></li><li><a>5 מתכונים לשבת</a></li><li><a>3 סלטים קלים</a></li></ul><h4>ניוזלטר</h4><p>הירשמו לקבלת 2 מתכונים בשבוע</p></div>`;
const FOOTER = `<div class="footer"><p>כל הזכויות שמורות 2024</p><a>תקנון</a><a>נגישות</a></div>`;
export const around = (main: string) => `${MENU}<div class="content">${main}${SHARE}${RELATED}${COMMENTS}</div>${SIDEBAR}${FOOTER}`;

/** מה שתוסף הקידום הנפוץ מוסיף לכל דף, והמתכון תלוי עליו */
export const graph = (title: string, ...recipe: unknown[]) => ({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Article', '@id': 'https://x.example/r/#article', isPartOf: { '@id': 'https://x.example/r/' }, author: { name: 'גלית', '@id': 'https://x.example/#/person/1' }, headline: title, wordCount: 640, commentCount: 2, articleSection: ['עוגות', 'מתכונים'] },
    { '@type': 'WebPage', '@id': 'https://x.example/r/', name: `${title} - המטבח של גלית`, breadcrumb: { '@id': 'https://x.example/r/#breadcrumb' }, potentialAction: [{ '@type': 'ReadAction', target: ['https://x.example/r/'] }] },
    { '@type': 'ImageObject', '@id': 'https://x.example/r/#primaryimage', url: 'https://x.example/pic.jpg', contentUrl: 'https://x.example/pic.jpg' },
    { '@type': 'BreadcrumbList', '@id': 'https://x.example/r/#breadcrumb', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'דף הבית', item: 'https://x.example/' }, { '@type': 'ListItem', position: 2, name: title }] },
    { '@type': 'WebSite', '@id': 'https://x.example/#website', name: 'המטבח של גלית', potentialAction: [{ '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: 'https://x.example/?s={search_term_string}' } }] },
    { '@type': ['Person', 'Organization'], '@id': 'https://x.example/#/person/1', name: 'גלית' },
    ...recipe,
  ],
});
/** שלבים כמו שהתוספים כותבים: השם זהה לטקסט, ולכל שלב קישור */
const howTo = (steps: string[], more: object = {}) => steps.map((text, i) => ({ '@type': 'HowToStep', text, name: text, url: `https://x.example/r/#step-${i}`, ...more }));

/* ---------- הקבוצה הראשונה ---------- */

const wprmItem = (amount: string, unit: string, name: string, notes = '') =>
  `<li class="wprm-recipe-ingredient" style="list-style-type: none;" data-uid="1"><span class="wprm-checkbox-container"><input type="checkbox" class="wprm-checkbox" aria-label="&nbsp;${amount} ${unit} ${name}"><label class="wprm-checkbox-label"><span class="sr-only screen-reader-text wprm-screen-reader-text">▢ </span></label></span>${amount && `<span class="wprm-recipe-ingredient-amount">${amount}</span>&#32;`}${unit && `<span class="wprm-recipe-ingredient-unit">${unit}</span>&#32;`}<span class="wprm-recipe-ingredient-name">${name}</span>${notes && `&#32;<span class="wprm-recipe-ingredient-notes wprm-recipe-ingredient-notes-faded">${notes}</span>`}</li>`;

const WPRM: PageCase = {
  name: 'כרטיס מתכון של WP Recipe Maker, עם קבוצות שיש רק בכרטיס',
  html: doc(
    'שטרודל תפוחים - המטבח של גלית',
    around(`<h1 class="entry-title">שטרודל תפוחים</h1><div class="wprm-recipe-snippet"><a class="wprm-recipe-jump" href="#r">קפצו למתכון</a></div><p>פעם הייתי בטוחה ש-2 כוסות סוכר זה מעט.</p>
<div id="wprm-recipe-container-812" class="wprm-recipe-container" data-servings="8"><h2 class="wprm-recipe-name">שטרודל תפוחים</h2>
<div class="wprm-recipe-times-container"><span class="wprm-recipe-time-label">זמן הכנה: </span><span class="wprm-recipe-details-minutes">40<span class="sr-only screen-reader-text"> דקות</span></span> <span>דקות</span></div>
<div class="wprm-recipe-ingredients-container"><h3 class="wprm-recipe-header wprm-recipe-ingredients-header">מצרכים&nbsp;<div class="wprm-recipe-adjustable-servings-container"><button class="wprm-recipe-adjustable-servings">1x</button><button class="wprm-recipe-adjustable-servings">2x</button></div></h3>
<div class="wprm-recipe-ingredient-group"><h4 class="wprm-recipe-group-name wprm-recipe-ingredient-group-name">לבצק</h4><ul class="wprm-recipe-ingredients">${wprmItem('3', 'כוסות', 'קמח לבן', '(מנופה)')}${wprmItem('200', 'גרם', 'חמאה קרה')}</ul></div>
<div class="wprm-recipe-ingredient-group"><h4 class="wprm-recipe-group-name wprm-recipe-ingredient-group-name">למילוי</h4><ul class="wprm-recipe-ingredients">${wprmItem('5', '', 'תפוחים')}${wprmItem('½', 'כפית', 'קינמון')}${wprmItem('', '', 'מיץ מחצי לימון')}</ul></div></div>
<div class="wprm-recipe-instructions-container"><h3>אופן הכנה&nbsp;</h3><ul class="wprm-recipe-instructions"><li id="s0"><div class="wprm-recipe-instruction-text">מעבדים קמח וחמאה לפירורים.</div></li></ul></div></div>`),
    `<meta property="og:site_name" content="המטבח של גלית"><meta property="og:title" content="שטרודל תפוחים - המטבח של גלית">${ld(
      graph('שטרודל תפוחים', {
        '@type': 'Recipe',
        name: 'שטרודל תפוחים',
        recipeYield: ['8', '8 מנות'],
        prepTime: 'PT0H40M',
        cookTime: 'P0DT0H50M',
        totalTime: 'PT90M',
        image: ['https://x.example/pic.jpg', 'https://x.example/pic-500x500.jpg'],
        recipeIngredient: ['3 כוסות קמח לבן ((מנופה))', '200 גרם חמאה קרה', '5 תפוחים', '½ כפית קינמון', 'מיץ מחצי לימון'],
        recipeInstructions: howTo(['מעבדים קמח וחמאה לפירורים.', 'מגרדים את התפוחים ומערבבים עם הקינמון והלימון.', 'מרדדים, ממלאים, מגלגלים ואופים 50 דקות ב-180&deg;.']),
        '@id': 'https://x.example/r/#recipe',
        isPartOf: { '@id': 'https://x.example/r/#article' },
      }),
      ' class="yoast-schema-graph"',
    )}`,
  ),
  want: {
    title: 'שטרודל תפוחים',
    ingredients: ['לבצק:', '3 כוסות קמח לבן (מנופה)', '200 גרם חמאה קרה', 'למילוי:', '5 תפוחים', '½ כפית קינמון', 'מיץ מחצי לימון'],
    steps: ['מעבדים קמח וחמאה לפירורים.', 'מגרדים את התפוחים ומערבבים עם הקינמון והלימון.', 'מרדדים, ממלאים, מגלגלים ואופים 50 דקות ב-180°.'],
    servings: 8,
    prepMinutes: 40,
    cookMinutes: 50,
  },
};

const TASTY: PageCase = {
  name: 'Tasty Recipes: קבוצות מודגשות בכרטיס, ושלבים בחלקים',
  html: doc(
    'פאי רועים | בישולים אצל נעם',
    around(`<h1>פאי רועים של חורף</h1><div class="tasty-recipes"><h2 class="tasty-recipes-title">פאי רועים</h2><div class="tasty-recipes-ingredients"><h3>מצרכים</h3><div data-tasty-recipes-customization="body-color.color"><h4>לבשר</h4><ul><li data-tr-ingredient-checkbox=""><span data-amount="700" data-unit="גרם">700 גרם</span> בשר טחון</li><li><span data-amount="1">1</span> בצל קצוץ</li></ul><h4>למחית</h4><ul><li><span data-amount="1" data-unit="ק&quot;ג">1 ק&quot;ג</span> תפוחי אדמה</li><li>50 גרם חמאה</li></ul></div></div></div>`),
    ld({
      '@context': 'https://schema.org',
      '@type': 'Recipe',
      name: 'פאי רועים',
      recipeYield: '6 מנות 1x',
      prepTime: 'PT25M',
      cookTime: 'PT45M',
      totalTime: 'PT1H10M',
      recipeIngredient: ['700 גרם בשר טחון', '1 בצל קצוץ', '1 ק&quot;ג תפוחי אדמה', '50 גרם חמאה'],
      recipeInstructions: [
        { '@type': 'HowToSection', name: 'הבשר', itemListElement: howTo(['מטגנים את הבצל ומוסיפים את הבשר.']) },
        { '@type': 'HowToSection', name: 'המחית', itemListElement: howTo(['מבשלים את תפוחי האדמה ומועכים עם החמאה.', 'מורחים מעל הבשר ואופים 45 דקות.']) },
      ],
    }),
  ),
  want: {
    title: 'פאי רועים',
    ingredients: ['לבשר:', '700 גרם בשר טחון', '1 בצל קצוץ', 'למחית:', '1 ק"ג תפוחי אדמה', '50 גרם חמאה'],
    steps: ['הבשר: מטגנים את הבצל ומוסיפים את הבשר.', 'המחית: מבשלים את תפוחי האדמה ומועכים עם החמאה.', 'מורחים מעל הבשר ואופים 45 דקות.'],
    servings: 6,
    prepMinutes: 25,
    cookMinutes: 45,
  },
};

const MEDIAVINE: PageCase = {
  name: 'Mediavine Create: שם השלב הוא תקציר חתוך',
  html: doc(
    'עוגיות קוקוס',
    around('<div class="mv-create-card"><h1>עוגיות קוקוס</h1><button class="mv-create-print-button">להדפיס</button><p>יוצאות 24 עוגיות</p></div>'),
    ld({
      '@context': 'http://schema.org',
      '@type': 'Recipe',
      name: 'עוגיות קוקוס',
      author: { '@type': 'Person', name: 'הילה' },
      recipeYield: '24 עוגיות',
      prepTime: 'PT900S',
      cookTime: 'PT12M',
      performTime: 'PT12M',
      totalTime: 'PT27M',
      recipeIngredient: ['200 גרם קוקוס טחון', '3 חלבונים', '&frac34; כוס סוכר'],
      recipeInstructions: [
        { '@type': 'HowToStep', text: 'מחממים תנור ל-170 מעלות ומרפדים תבנית בנייר אפייה.', position: 1, name: 'מחממים תנור ל-170...', url: 'https://x.example/#mv_create_1' },
        { '@type': 'HowToStep', text: 'מערבבים הכול, יוצרים כדורים ואופים 12 דקות.', position: 2, name: 'מערבבים הכול, יוצרים...', url: 'https://x.example/#mv_create_2' },
      ],
      nutrition: { '@type': 'NutritionInformation', calories: '80 calories', servingSize: '1' },
    }),
  ),
  want: { title: 'עוגיות קוקוס', ingredients: ['200 גרם קוקוס טחון', '3 חלבונים', '¾ כוס סוכר'], steps: ['מחממים תנור ל-170 מעלות ומרפדים תבנית בנייר אפייה.', 'מערבבים הכול, יוצרים כדורים ואופים 12 דקות.'], servings: 24, prepMinutes: 15, cookMinutes: 12 },
};

const CARD_BLOCK: PageCase = {
  name: 'Recipe Card Blocks: שם של קבוצה הוא שורה ברשימה, ותמונות בתוך השלבים',
  html: doc(
    'סלט חצילים קלויים | על האש',
    around(`<h1>סלט חצילים קלויים</h1><div class="wp-block-wpzoom-recipe-card-block-recipe-card"><h2 class="recipe-card-title">סלט חצילים קלויים</h2>
<div class="recipe-card-details"><div class="detail-item detail-item-0"><span class="detail-item-label">מנות</span><p class="detail-item-value">4</p><span class="detail-item-unit">מנות</span></div></div>
<div class="recipe-card-ingredients"><h3 class="ingredients-title">מצרכים</h3><ul class="ingredients-list layout-1-column"><li class="ingredient-item"><span class="tick-circle"></span><p class="ingredient-item-name is-strikethrough-active"><span class="wpzoom-rcb-ingredient-amount">2</span> <span class="wpzoom-rcb-ingredient-name">חצילים גדולים</span></p></li><li class="ingredient-item"><p class="ingredient-item-name">חופן פטרוזיליה</p></li><li class="ingredient-item ingredient-item-group"><strong class="ingredient-item-group-title">לרוטב</strong></li><li class="ingredient-item"><p class="ingredient-item-name">3 כפות טחינה גולמית</p></li><li class="ingredient-item"><p class="ingredient-item-name">2 כפות מיץ לימון</p></li></ul></div></div>`),
    ld({
      '@context': 'https://schema.org',
      '@type': 'Recipe',
      name: 'סלט חצילים קלויים',
      recipeYield: ['4', '4 מנות'],
      prepTime: 'PT30M',
      recipeIngredient: ['2 חצילים גדולים', 'חופן פטרוזיליה', '3 כפות טחינה גולמית', '2 כפות מיץ לימון'],
      recipeInstructions: [
        { '@type': 'HowToStep', name: 'קולים את החצילים על להבה גלויה.', text: 'קולים את החצילים על להבה גלויה. <img class="direction-step-image" src="/1.jpg" alt="חציל על האש"/>' },
        { '@type': 'HowToStep', name: 'קולפים וקוצצים.', text: 'קולפים וקוצצים.<br><br>' },
        { '@type': 'HowToStep', name: '', text: 'מערבבים עם הרוטב ומפזרים פטרוזיליה.' },
      ],
    }),
  ),
  want: {
    title: 'סלט חצילים קלויים',
    ingredients: ['2 חצילים גדולים', 'חופן פטרוזיליה', 'לרוטב:', '3 כפות טחינה גולמית', '2 כפות מיץ לימון'],
    steps: ['קולים את החצילים על להבה גלויה.', 'קולפים וקוצצים.', 'מערבבים עם הרוטב ומפזרים פטרוזיליה.'],
    servings: 4,
    prepMinutes: 30,
  },
};

const ZIP: PageCase = {
  name: 'Zip Recipes: שלבים כמחרוזות, וכותרות של קבוצות בתוך הרשימה עצמה',
  html: doc(
    'לחמניות ביתיות - אופים בבית',
    around('<h1>לחמניות ביתיות</h1>'),
    ld({ '@context': 'http://schema.org', '@type': 'Recipe', name: 'לחמניות ביתיות', recipeYield: '12', prepTime: 'PT0H20M', cookTime: 'PT0H18M', totalTime: 'PT2H8M', recipeIngredient: ['לבצק:', '4 כוסות קמח', '1 כף שמרים יבשים', '1.5 כוסות מים', 'להברשה:', '1 ביצה טרופה', 'שומשום'], recipeInstructions: ['לשים את כל חומרי הבצק 8 דקות ומתפיחים שעה וחצי.', 'יוצרים 12 כדורים, מברישים בביצה ומפזרים שומשום.', 'אופים 18 דקות ב-190 מעלות.'] }),
  ),
  want: { title: 'לחמניות ביתיות', ingredients: ['לבצק:', '4 כוסות קמח', '1 כף שמרים יבשים', '1.5 כוסות מים', 'להברשה:', '1 ביצה טרופה', 'שומשום'], steps: ['לשים את כל חומרי הבצק 8 דקות ומתפיחים שעה וחצי.', 'יוצרים 12 כדורים, מברישים בביצה ומפזרים שומשום.', 'אופים 18 דקות ב-190 מעלות.'], servings: 12, prepMinutes: 20, cookMinutes: 18 },
};

const EASY: PageCase = {
  name: 'EasyRecipe: microdata, עם קבוצות בלי סימון',
  html: doc(
    'עוף בסילאן | הסיר של אבי',
    around(`<div class="easyrecipe" itemscope itemtype="http://schema.org/Recipe"><link itemprop="image" href="/chicken.jpg"/><div itemprop="name" class="ERSName">עוף בסילאן</div><div class="ERSClear"></div><div class="ERSTimes"><div class="ERSTime"><div class="ERSTimeHeading">Prep time</div><div class="ERSTimeItem"><time itemprop="prepTime" datetime="PT15M">15 mins</time></div></div><div class="ERSTime"><time itemprop="cookTime" datetime="PT1H10M">1 hour 10 mins</time></div></div>
<div class="ERSDetails"><div class="ERSAuthor">מאת: <span itemprop="author">אבי</span></div><div class="ERSServes">מנות: <span itemprop="recipeYield">5</span></div></div>
<div class="ERSIngredients"><div class="ERSIngredientsHeader ERSHeading">מצרכים</div><ul><li class="ingredient" itemprop="ingredients">8 כרעי עוף</li><li class="ingredient" itemprop="ingredients">2 בצלים</li></ul><div class="ERSSectionHead">למרינדה</div><ul><li class="ingredient" itemprop="ingredients">3 כפות סילאן</li><li class="ingredient" itemprop="ingredients">1 כפית פפריקה</li></ul></div>
<div class="ERSInstructions"><div class="ERSInstructionsHeader ERSHeading">הוראות</div><div class="instructions"><ol><li class="instruction" itemprop="recipeInstructions">מערבבים את המרינדה ומשרים את העוף שעה.</li><li class="instruction" itemprop="recipeInstructions">מסדרים על הבצל ואופים 70 דקות.</li></ol></div></div><div class="endeasyrecipe" title="style001" style="display: none">3.5.3251</div></div>`),
  ),
  want: { title: 'עוף בסילאן', ingredients: ['8 כרעי עוף', '2 בצלים', 'למרינדה:', '3 כפות סילאן', '1 כפית פפריקה'], steps: ['מערבבים את המרינדה ומשרים את העוף שעה.', 'מסדרים על הבצל ואופים 70 דקות.'], servings: 5, prepMinutes: 15, cookMinutes: 70 },
};

const widget = (type: string, inner: string) => `<div class="elementor-element elementor-element-7a1 elementor-widget elementor-widget-${type}" data-element_type="widget"><div class="elementor-widget-container">\n${inner}\n</div></div>`;
const iconList = (items: string[]) => widget('icon-list', `<ul class="elementor-icon-list-items">${items.map((t) => `<li class="elementor-icon-list-item"><span class="elementor-icon-list-icon"><i aria-hidden="true" class="fas fa-check"></i></span><span class="elementor-icon-list-text">${t}</span></li>`).join('')}</ul>`);
const ELEMENTOR: PageCase = {
  name: 'Elementor: כל כותרת וכל רשימה בווידג׳ט משלה',
  html: doc(
    'מרק אפונה ירוק - מתכונים של יעל',
    `<header>${MENU}</header><section class="elementor-section">${widget('theme-post-title', '<h1 class="elementor-heading-title">מרק אפונה ירוק</h1>')}${iconList(['זמן הכנה: 15 דק&#8217;', 'זמן בישול: 40 דק&#8217;', '6 מנות', 'קל'])}${widget('text-editor', '<p>מרק סמיך ומנחם, בלי שמנת.</p>')}
${widget('heading', '<h2 class="elementor-heading-title elementor-size-default">מצרכים</h2>')}${iconList(['500 גרם אפונה קפואה', '1 בצל', '2 תפוחי אדמה', '1 ליטר מים', 'מלח ופלפל'])}
${widget('heading', '<h2 class="elementor-heading-title elementor-size-default">אופן ההכנה</h2>')}${widget('text-editor', '<p>מטגנים את הבצל עד שהוא זהוב.</p><p>מוסיפים את שאר המצרכים ומבשלים 40 דקות.</p><p>טוחנים ומתבלים.</p>')}
${widget('share-buttons', '<div class="elementor-share-btn"><span>Facebook</span></div>')}${widget('posts', '<h3>אולי יעניין אותך גם</h3><article><h3><a>מרק עגבניות</a></h3></article>')}</section>${FOOTER}`,
  ),
  want: { title: 'מרק אפונה ירוק', ingredients: ['500 גרם אפונה קפואה', '1 בצל', '2 תפוחי אדמה', '1 ליטר מים', 'מלח ופלפל'], steps: ['מטגנים את הבצל עד שהוא זהוב.', 'מוסיפים את שאר המצרכים ומבשלים 40 דקות.', 'טוחנים ומתבלים.'], servings: 6, prepMinutes: 15, cookMinutes: 40, guessed: true },
};

const GUTENBERG: PageCase = {
  name: 'Gutenberg: בלי כרטיס, רשימה בשתי עמודות וטיפ בסוף',
  html: doc(
    'פוקאצ׳ה עם זיתים &#8211; לחם וחברים',
    around(`<article><h1 class="wp-block-post-title">פוקאצ&#8217;ה עם זיתים</h1><p class="has-medium-font-size">בצק אחד, קערה אחת, ובלי מיקסר.</p><figure class="wp-block-image"><img src="/f.jpg" alt="2 כוסות"/><figcaption class="wp-element-caption">פוקאצ&#8217;ה חמה מהתנור</figcaption></figure>
<h2 class="wp-block-heading">מה צריך?</h2><div class="wp-block-columns"><div class="wp-block-column"><ul class="wp-block-list"><li>500 גרם קמח לחם</li><li>7 גרם שמרים יבשים</li><li>כפית סוכר</li></ul></div><div class="wp-block-column"><ul class="wp-block-list"><li>380 מ&#8221;ל מים פושרים</li><li>&#189; כוס זיתים שחורים</li><li>מלח גס</li></ul></div></div>
<h2 class="wp-block-heading">איך מכינים?</h2><ol class="wp-block-list"><li>מערבבים קמח, שמרים, סוכר ומים ומתפיחים שעתיים.</li><li>מעבירים לתבנית משומנת, תוחבים זיתים ומפזרים מלח גס.</li><li>אופים 25 דקות ב-220 מעלות.</li></ol>
<p><strong>טיפ:</strong> אפשר להתפיח לילה במקרר.</p></article>`),
    '<meta property="og:title" content="פוקאצ׳ה עם זיתים - לחם וחברים"><meta property="og:site_name" content="לחם וחברים">',
  ),
  want: {
    title: 'פוקאצ’ה עם זיתים',
    ingredients: ['500 גרם קמח לחם', '7 גרם שמרים יבשים', 'כפית סוכר', '380 מ"ל מים פושרים', '½ כוס זיתים שחורים', 'מלח גס'],
    steps: ['מערבבים קמח, שמרים, סוכר ומים ומתפיחים שעתיים.', 'מעבירים לתבנית משומנת, תוחבים זיתים ומפזרים מלח גס.', 'אופים 25 דקות ב-220 מעלות.'],
    notes: 'אפשר להתפיח לילה במקרר.',
    guessed: true,
  },
};

const BLOGSPOT_BR: PageCase = {
  name: 'Blogspot: הכול ב-br בתוך span, עם קו תחתון לקבוצות',
  html: doc(
    'הבלוג של תמי: עוגת שוקולד לפסח',
    `<div class="main"><h3 class="post-title entry-title" itemprop="name">עוגת שוקולד לפסח</h3><div class="post-body entry-content" id="post-body-123"><div dir="rtl" style="text-align: right;" trbidi="on"><span style="font-family: arial, helvetica, sans-serif;">עוגה בלי קמח, שכולם מבקשים ממני כל שנה.<br /><br /><b><u>המצרכים:</u></b><br /><br /><u>לעוגה:</u><br />200 גרם שוקולד מריר&nbsp;<br />&nbsp;6 ביצים<br />כוס סוכר<br /><br /><u>לציפוי:</u><br />100 מ"ל שמנת מתוקה<br />100 גרם שוקולד<br /><br /><b><u>אופן ההכנה:</u></b><br />ממיסים את השוקולד.<br />מקציפים ביצים וסוכר 10 דקות ומקפלים פנימה את השוקולד.<br />אופים 35 דקות ב-170 מעלות.<br />מחממים שמנת, ממיסים בה את השוקולד ויוצקים על העוגה הקרה.<br /><br />בתיאבון!<br />תמי</span></div><div style="clear: both;"></div></div>
<div class="post-footer"><span class="post-author vcard">פורסם על ידי <span class="fn">תמי</span></span> <span>ב- 20:14</span><div class="post-share-buttons"><a>שלח באימייל</a></div><span class="post-labels">תוויות: <a>עוגות</a>, <a>פסח</a></span></div>
<div class="comments" id="comments"><h4>3 תגובות:</h4><p>אנונימי: שמתי 250 גרם שוקולד</p></div></div>`,
  ),
  want: {
    title: 'עוגת שוקולד לפסח',
    ingredients: ['לעוגה:', '200 גרם שוקולד מריר', '6 ביצים', 'כוס סוכר', 'לציפוי:', '100 מ"ל שמנת מתוקה', '100 גרם שוקולד'],
    steps: ['ממיסים את השוקולד.', 'מקציפים ביצים וסוכר 10 דקות ומקפלים פנימה את השוקולד.', 'אופים 35 דקות ב-170 מעלות.', 'מחממים שמנת, ממיסים בה את השוקולד ויוצקים על העוגה הקרה.'],
    guessed: true,
  },
};

const row = (t: string) => `<div dir="rtl" style="text-align: right;"><span style="font-size: large;">${t}</span></div>`;
const BLOGSPOT_DIV: PageCase = {
  name: 'Blogspot: כל שורה ב-div משלה, תבליטים ומספרים שהוקלדו ביד',
  html: doc(
    'קציצות פרסה',
    `<div class="post hentry"><h1 class="post-title">קציצות פרסה של דודה רחל</h1><div class="post-body">${row('<br />')}${row('כמות: 20 קציצות')}${row('&nbsp;')}${row('<b>חומרים :</b>')}${['- 1 ק"ג פרסה', '- 2 ביצים', '- 3 כפות קמח מצה', '- מלח, פלפל', '- שמן לטיגון'].map(row).join('')}${row('<b>הכנה:</b>')}${['1. מנקים ופורסים את הפרסה ומבשלים 20 דקות.', '2. סוחטים היטב, קוצצים ומערבבים עם שאר החומרים.', '3. יוצרים קציצות ומטגנים 3 דקות מכל צד.'].map(row).join('')}</div><div class="post-footer">פורסם ב-12 במרץ</div></div>${SIDEBAR}`,
  ),
  want: { title: 'קציצות פרסה', ingredients: ['1 ק"ג פרסה', '2 ביצים', '3 כפות קמח מצה', 'מלח, פלפל', 'שמן לטיגון'], steps: ['מנקים ופורסים את הפרסה ומבשלים 20 דקות.', 'סוחטים היטב, קוצצים ומערבבים עם שאר החומרים.', 'יוצרים קציצות ומטגנים 3 דקות מכל צד.'], servings: 20, guessed: true },
};

const wix = (t: string, bold = false) => `<div type="paragraph" data-hook="rcv-block"><p class="jXkL2 lT9n" dir="auto"><span class="vkIF2"><span${bold ? ' style="font-weight:700"' : ''}>${t}</span></span></p></div><div type="empty-line"><div class="z"><br role="presentation"/></div></div>`;
const WIX: PageCase = {
  name: 'Wix: טקסט בתוך שכבות של span, והדגשה ב-style',
  html: doc(
    'בראוניז טחינה',
    `<div id="SITE_HEADER"><nav><a>בית</a><a>בלוג</a></nav></div><div data-hook="post"><h1 data-hook="post-title"><span class="blog-post-title-font">בראוניז טחינה</span></h1><span data-hook="time-to-read">זמן קריאה 2 דקות</span><span>עודכן: 4 בפבר׳ 2023</span><div data-hook="post-description">${wix('חיפשתי בראוניז שלא מתייבש אחרי יום.')}${wix('מצרכים', true)}${['200 גרם שוקולד מריר', '100 גרם חמאה', '3 ביצים', '3/4 כוס סוכר חום', 'חצי כוס טחינה גולמית'].map((t) => wix(t)).join('')}${wix('אופן ההכנה', true)}${['ממיסים שוקולד וחמאה ומצננים מעט.', 'טורפים פנימה את הסוכר והביצים.', 'יוצקים לתבנית, מטפטפים מעל את הטחינה ואופים 22 דקות.'].map((t) => wix(t)).join('')}</div>
<div data-hook="post-footer"><span>75 צפיות</span><span>2 תגובות</span><button>Post not marked as liked</button></div></div><div><h2>פוסטים אחרונים</h2><a>הצג הכול</a><a>עוגת יום הולדת ב-5 דקות</a></div><div><h2>תגובות</h2><p>דרג את הפוסט</p></div>`,
    '<meta property="og:title" content="בראוניז טחינה"><meta property="og:site_name" content="My Site 1">',
  ),
  want: { title: 'בראוניז טחינה', ingredients: ['200 גרם שוקולד מריר', '100 גרם חמאה', '3 ביצים', '3/4 כוס סוכר חום', 'חצי כוס טחינה גולמית'], steps: ['ממיסים שוקולד וחמאה ומצננים מעט.', 'טורפים פנימה את הסוכר והביצים.', 'יוצקים לתבנית, מטפטפים מעל את הטחינה ואופים 22 דקות.'], guessed: true },
};

const ricos = (type: string, text: string) => ({ type, id: 'a1', nodes: [{ type: 'TEXT', id: '', nodes: [], textData: { text, decorations: [] } }] });
const WIX_JSON: PageCase = {
  name: 'Wix: התוכן נמצא רק בנתונים שבתוך script',
  html: doc(
    'שקשוקה ירוקה | הבלוג של רוני',
    `<div id="SITE_CONTAINER"></div><script type="application/json" id="wix-warmup-data">${json({
      platform: { ssrPropsUpdates: [{ a: { 'post-title': 'שקשוקה ירוקה' } }] },
      appsWarmupData: { blog: { 'post-1': { post: { title: 'שקשוקה ירוקה', richContent: { nodes: [ricos('PARAGRAPH', 'ארוחת בוקר של שבת.'), ricos('HEADING', 'מצרכים'), { type: 'BULLETED_LIST', nodes: ['6 ביצים', '500 גרם תרד', '1 בצל', '100 מ"ל שמנת'].map((t) => ({ type: 'LIST_ITEM', nodes: [ricos('PARAGRAPH', t)] })) }, ricos('HEADING', 'הכנה'), { type: 'ORDERED_LIST', nodes: ['מטגנים את הבצל, מוסיפים תרד ושמנת ומבשלים 10 דקות.', 'שוברים פנימה את הביצים ומכסים ל-5 דקות.'].map((t) => ({ type: 'LIST_ITEM', nodes: [ricos('PARAGRAPH', t)] })) }] } } } } },
    })}</script>`,
  ),
  want: { title: 'שקשוקה ירוקה', ingredients: ['6 ביצים', '500 גרם תרד', '1 בצל', '100 מ"ל שמנת'], steps: ['מטגנים את הבצל, מוסיפים תרד ושמנת ומבשלים 10 דקות.', 'שוברים פנימה את הביצים ומכסים ל-5 דקות.'], guessed: true },
};

const cells = (rows: [string, string][]) => rows.map(([a, b]) => `<tr><td class="txt">${a}</td><td class="txt">${b}</td></tr>`).join('');
const ASPNET: PageCase = {
  name: 'אתר ותיק: טבלאות בתוך טבלאות, ושם וכמות בתאים נפרדים',
  html: `<HTML dir=rtl><HEAD><META http-equiv=Content-Type content="text/html; charset=windows-1255"><TITLE>מתכון לגפילטע פיש - פורטל האוכל</TITLE></HEAD><BODY bgColor=#ffffff><FORM name="aspnetForm" method="post" action="recipe.aspx?id=77" id="aspnetForm"><INPUT type="hidden" name="__VIEWSTATE" value="/wEPDwUKLTE2${'A9x+/'.repeat(60)}">
<TABLE width=780 border=0><TR><TD colspan=2><A href="default.aspx">ראשי</A> | <A href="cat.aspx">מתכונים</A> | <A href="forum.aspx">פורום</A></TD></TR><TR><TD vAlign=top width=160><TABLE><TR><TD><A href="r1.aspx">סלט ביצים</A></TD></TR><TR><TD><A href="r2.aspx">קוגל</A></TD></TR></TABLE></TD>
<TD vAlign=top><SPAN id="lblTitle" class="title">גפילטע פיש</SPAN><BR><FONT size=2>מאת: שרה&nbsp;&nbsp;|&nbsp;&nbsp;מספר מנות: 10&nbsp;&nbsp;|&nbsp;&nbsp;זמן הכנה: 45 דקות</FONT><BR><B>מצרכים:</B><TABLE cellSpacing=0>${cells([['קרפיון טחון', '1 ק&quot;ג'], ['ביצים', '3'], ['קמח מצה', '4 כפות'], ['סוכר', '2 כפות'], ['גזר', '2 יחידות']])}</TABLE><B>אופן ההכנה:</B><BR>מערבבים את הדג עם הביצים, הקמח והסוכר.<BR>יוצרים קציצות ומניחים בסיר עם פרוסות גזר.<BR>מכסים במים ומבשלים שעה וחצי על אש קטנה.<BR><BR><A href="print.aspx?id=77">הדפס מתכון</A> <A href="send.aspx">שלח לחבר</A></TD></TR></TABLE></FORM></BODY></HTML>`,
  want: { title: 'גפילטע פיש', ingredients: ['1 ק"ג קרפיון טחון', '3 ביצים', '4 כפות קמח מצה', '2 כפות סוכר', '2 יחידות גזר'], steps: ['מערבבים את הדג עם הביצים, הקמח והסוכר.', 'יוצרים קציצות ומניחים בסיר עם פרוסות גזר.', 'מכסים במים ומבשלים שעה וחצי על אש קטנה.'], servings: 10, prepMinutes: 45, guessed: true },
};

const PORTAL_BROKEN: PageCase = {
  name: 'פורטל: JSON-LD שבור, עם גרשיים וירידות שורה באמצע',
  html: doc(
    'אוסובוקו ביין אדום: המתכון המלא | פורטל לדוגמה אוכל',
    around('<h1>אוסובוקו ביין אדום: המתכון המלא</h1>'),
    `${ld({ '@context': 'https://schema.org', '@type': 'NewsArticle', headline: 'אוסובוקו ביין אדום: המתכון המלא', articleBody: 'צריך 2 ק"ג בשר' })}<script type="application/ld+json">
{ "@context": "https://schema.org/", "@type": "Recipe", "name": "אוסובוקו ביין אדום",
"recipeYield": "6", "prepTime": "PT30M", "cookTime": "PT3H",
"recipeIngredient": ["1.5 ק"ג אוסובוקו", "250 מ"ל יין אדום", "2 גזרים",],
"recipeInstructions": "צורבים את הבשר מכל הצדדים.
מוסיפים גזר ויין ומביאים לרתיחה.
מבשלים 3 שעות על אש קטנה.", }
</script>`,
  ),
  want: { title: 'אוסובוקו ביין אדום', ingredients: ['1.5 ק"ג אוסובוקו', '250 מ"ל יין אדום', '2 גזרים'], steps: ['צורבים את הבשר מכל הצדדים.', 'מוסיפים גזר ויין ומביאים לרתיחה.', 'מבשלים 3 שעות על אש קטנה.'], servings: 6, prepMinutes: 30, cookMinutes: 180 },
};

const PORTAL_ARTICLE: PageCase = {
  name: 'פורטל: כתבה בלי מתכון מסודר, עם "קראו גם" ופרסומות באמצע הרשימה',
  html: doc(
    'לביבות תירס שהילדים יבקשו שוב | פורטל לדוגמה',
    `${MENU}<article><h1>לביבות תירס שהילדים יבקשו שוב</h1><h2>ארוחת ערב ב-20 דקות ובלי טיגון עמוק</h2><span class="author">דנה לוי-דוגמה</span> <time>14:32 | 12.11.23</time>
<figure><img src="/c.jpg"><figcaption>לביבות תירס (צילום: שחר דוגמה)</figcaption></figure><p>יש ימים שאין כוח לכלום. בשביל הימים האלה יש לביבות.</p>
<p><strong>המצרכים (ל-15 לביבות):</strong></p><p>2 כוסות גרעיני תירס<br>2 ביצים<br></p><div class="ad-slot"><span>פרסומת</span></div><p><strong>קראו גם: <a href="/x">10 מתכונים ללביבות מושלמות</a></strong></p><p>½ כוס קמח<br>כפית אבקת אפייה<br>שמן לטיגון</p><div class="inread"><script>ads("<p>")</script></div>
<p><strong>אופן ההכנה:</strong></p><p>1. טוחנים חצי מהתירס עם הביצים.</p><p>לעוד מתכונים: <a href="/y">לחצו כאן</a></p><p>2. מוסיפים קמח, אבקת אפייה ואת שאר התירס.</p><p>3. מטגנים כפות מהתערובת 2 דקות מכל צד.</p>
<div class="tags">תגיות: <a>לביבות</a><a>תירס</a></div></article><div class="taboola"><h4>עוד באתר</h4><a>כמה עולה ארוחה זוגית?</a></div>${COMMENTS}`,
    ld({ '@context': 'https://schema.org', '@type': 'NewsArticle', headline: 'לביבות תירס שהילדים יבקשו שוב', image: ['/c.jpg'] }),
  ),
  want: { title: 'לביבות תירס שהילדים יבקשו שוב', ingredients: ['2 כוסות גרעיני תירס', '2 ביצים', '½ כוס קמח', 'כפית אבקת אפייה', 'שמן לטיגון'], steps: ['טוחנים חצי מהתירס עם הביצים.', 'מוסיפים קמח, אבקת אפייה ואת שאר התירס.', 'מטגנים כפות מהתערובת 2 דקות מכל צד.'], servings: 15, guessed: true },
};

const ONE_STRING: PageCase = {
  name: 'כל ההוראות במחרוזת אחת עם מספרים',
  html: doc('קרפ צרפתי', around('<h1>קרפ צרפתי</h1>'), ld({ '@type': 'Recipe', '@context': 'http://schema.org', name: 'קרפ צרפתי', recipeYield: '10 יחידות', totalTime: 'PT30M', recipeIngredient: ['2 ביצים', '1.5 כוסות חלב', 'כוס קמח'], recipeInstructions: '1.טורפים את כל המצרכים לבלילה חלקה. 2.מצננים 20 דקות במקרר. 3.יוצקים מצקת למחבת חמה ומטגנים דקה מכל צד.' })),
  want: { title: 'קרפ צרפתי', ingredients: ['2 ביצים', '1.5 כוסות חלב', 'כוס קמח'], steps: ['טורפים את כל המצרכים לבלילה חלקה.', 'מצננים 20 דקות במקרר.', 'יוצקים מצקת למחבת חמה ומטגנים דקה מכל צד.'], servings: 10, prepMinutes: 30 },
};

const HTML_STEPS: PageCase = {
  name: 'הוראות ומצרכים כ-HTML בתוך JSON-LD, עם כותרות מודגשות',
  html: doc(
    'לזניה תרד',
    around('<h1>לזניה תרד</h1>'),
    ld({ '@type': 'Recipe', name: 'לזניה תרד', recipeYield: 'כ-8 מנות', prepTime: '30 דקות', cookTime: '45 דקות', recipeIngredient: '<p><strong>לרוטב:</strong></p><ul><li>1 ליטר חלב</li><li>60 גרם קמח</li></ul><p><strong>להרכבה:</strong></p><ul><li>12 דפי לזניה</li><li>800 גרם תרד</li></ul>', recipeInstructions: '<p><strong>מכינים את הרוטב:</strong></p><ol>\n<li>מבשלים חלב וקמח תוך כדי ערבוב.</li>\n</ol><p><strong>מרכיבים:</strong></p><ol><li>מניחים שכבות של דפים, תרד ורוטב.</li><li>אופים 45 דקות.&nbsp;</li></ol><p>&nbsp;</p>' }),
  ),
  want: { title: 'לזניה תרד', ingredients: ['לרוטב:', '1 ליטר חלב', '60 גרם קמח', 'להרכבה:', '12 דפי לזניה', '800 גרם תרד'], steps: ['מכינים את הרוטב: מבשלים חלב וקמח תוך כדי ערבוב.', 'מרכיבים: מניחים שכבות של דפים, תרד ורוטב.', 'אופים 45 דקות.'], servings: 8, prepMinutes: 30, cookMinutes: 45 },
};

const AMP: PageCase = {
  name: 'AMP: תפריט צד ופרסומות בתגיות משלהם, בלי JSON-LD',
  html: `<!doctype html><html ⚡ lang="he" dir="rtl"><head><meta charset="utf-8"><title>סלט קוסקוס צבעוני - אוכל מהיר</title><link rel="canonical" href="https://x.example/r"><style amp-custom>h1{color:red}</style></head><body><amp-sidebar id="s" layout="nodisplay"><ul><li>מתכונים</li><li>מצרכים</li><li>הכנה</li></ul></amp-sidebar><h1>סלט קוסקוס צבעוני</h1><amp-img src="/k.jpg" width="1" height="1"><noscript><img src="/k.jpg"></noscript></amp-img>
<h2>מצרכים</h2><ul>${li(['כוס קוסקוס', '2 מלפפונים', '1 פלפל אדום', 'חצי כוס פטרוזיליה קצוצה'])}</ul><amp-ad width="300" height="250" type="x"><div placeholder>טוען פרסומת 2 שניות</div></amp-ad><h2>הוראות הכנה</h2><ol>${li(['יוצקים כוס מים רותחים על הקוסקוס ומכסים 5 דקות.', 'קוצצים את הירקות דק.', 'מערבבים הכול ומגישים.'])}</ol><amp-social-share type="facebook"></amp-social-share><footer>אוכל מהיר</footer></body></html>`,
  want: { title: 'סלט קוסקוס צבעוני', ingredients: ['כוס קוסקוס', '2 מלפפונים', '1 פלפל אדום', 'חצי כוס פטרוזיליה קצוצה'], steps: ['יוצקים כוס מים רותחים על הקוסקוס ומכסים 5 דקות.', 'קוצצים את הירקות דק.', 'מערבבים הכול ומגישים.'], guessed: true },
};

const NUMBERS_APART: PageCase = {
  name: 'מספר השלב באלמנט נפרד, וכותרת מעל כל כמות',
  html: doc(
    'ניוקי דלעת | טעם של בית',
    around(`<h1>ניוקי דלעת</h1><div class="recipe-meta"><div><span class="label">זמן הכנה</span><span class="value">50 דקות</span></div><div><span class="label">דרגת קושי</span><span class="value">בינוני</span></div><div><span class="label">מנות</span><span class="value">4</span></div></div>
<div class="ingredients"><h3>רכיבים:</h3><div class="col"><ul>${li(['600 גרם דלעת', '1 ביצה'])}</ul></div><div class="col"><ul>${li(['2 כוסות קמח', 'קורט אגוז מוסקט'])}</ul></div></div>
<div class="steps"><h3>שלבי הכנה</h3>${['אופים את הדלעת ומועכים.', 'מערבבים עם שאר הרכיבים לבצק רך.', 'חותכים לכריות ומבשלים עד שהן צפות.'].map((t, i) => `<div class="step"><div class="step-number">${i + 1}</div><div class="step-text"><p>${t}</p></div></div>`).join('')}</div>`),
  ),
  want: { title: 'ניוקי דלעת', ingredients: ['600 גרם דלעת', '1 ביצה', '2 כוסות קמח', 'קורט אגוז מוסקט'], steps: ['אופים את הדלעת ומועכים.', 'מערבבים עם שאר הרכיבים לבצק רך.', 'חותכים לכריות ומבשלים עד שהן צפות.'], servings: 4, prepMinutes: 50, guessed: true },
};

const DT_GROUPS: PageCase = {
  name: 'קבוצות ב-dt ומצרכים ב-dd',
  html: doc(
    'טארט לימון | הקונדיטוריה הביתית',
    around(`<h1>טארט לימון</h1><h2>מצרכים</h2><dl><dt>בצק פריך</dt><dd>250 גרם קמח</dd><dd>125 גרם חמאה</dd><dt>קרם לימון</dt><dd>4 ביצים</dd><dd>¾ כוס מיץ לימון</dd><dd>כוס סוכר</dd></dl><h2>הכנה</h2><p>מעבדים את חומרי הבצק, מרדדים לתבנית ואופים 20 דקות.</p><p>מבשלים את חומרי הקרם תוך ערבוב עד שהוא מסמיך.</p><p>יוצקים על הבצק ומצננים 4 שעות.</p>`),
  ),
  want: { title: 'טארט לימון', ingredients: ['בצק פריך:', '250 גרם קמח', '125 גרם חמאה', 'קרם לימון:', '4 ביצים', '¾ כוס מיץ לימון', 'כוס סוכר'], steps: ['מעבדים את חומרי הבצק, מרדדים לתבנית ואופים 20 דקות.', 'מבשלים את חומרי הקרם תוך ערבוב עד שהוא מסמיך.', 'יוצקים על הבצק ומצננים 4 שעות.'], guessed: true },
};

const DIV_CELLS: PageCase = {
  name: 'כמות, יחידה ושם ב-div נפרדים',
  html: doc(
    'אורז עם עדשים | סיר גדול',
    around(`<h1>אורז עם עדשים</h1><h2>מצרכים</h2><div class="ing-table">${[['2', 'כוסות', 'אורז'], ['1', 'כוס', 'עדשים ירוקות'], ['3', '', 'בצלים'], ['1/2', 'כפית', 'כמון'], ['', '', 'מלח']].map(([q, u, n]) => `<div class="ing-row"><div class="qty">${q}</div><div class="unit">${u}</div><div class="name">${n}</div></div>`).join('')}</div>
<h2>אופן הכנה</h2><div class="prep"><p>מבשלים את העדשים 15 דקות.</p><p>מטגנים את הבצל עד שהוא שחום.</p><p>מוסיפים אורז, תבלינים ו-3 כוסות מים ומבשלים 18 דקות.</p></div>`),
  ),
  want: { title: 'אורז עם עדשים', ingredients: ['2 כוסות אורז', '1 כוס עדשים ירוקות', '3 בצלים', '1/2 כפית כמון', 'מלח'], steps: ['מבשלים את העדשים 15 דקות.', 'מטגנים את הבצל עד שהוא שחום.', 'מוסיפים אורז, תבלינים ו-3 כוסות מים ומבשלים 18 דקות.'], guessed: true },
};

const DIV_NAME_FIRST: PageCase = {
  name: 'שם המצרך ב-div אחד והכמות ב-div שאחריו',
  html: doc(
    'ממרח חומוס ביתי',
    around(`<h1>ממרח חומוס ביתי</h1><h3>מצרכים</h3>${[['גרגירי חומוס יבשים', '500 גרם'], ['טחינה גולמית', '1 כוס'], ['לימונים', '2'], ['שום', '3 שיניים'], ['מלח', 'לפי הטעם']].map(([n, a]) => `<div class="row"><div class="cell">${n}</div><div class="cell">${a}</div></div>`).join('')}<h3>הכנה</h3><p>משרים את החומוס לילה שלם.</p><p>מבשלים שעתיים, עד שהגרגירים נמעכים.</p><p>טוחנים עם שאר המצרכים למרקם חלק.</p>`),
  ),
  want: { title: 'ממרח חומוס ביתי', ingredients: ['500 גרם גרגירי חומוס יבשים', '1 כוס טחינה גולמית', '2 לימונים', '3 שיניים שום', 'מלח לפי הטעם'], steps: ['משרים את החומוס לילה שלם.', 'מבשלים שעתיים, עד שהגרגירים נמעכים.', 'טוחנים עם שאר המצרכים למרקם חלק.'], guessed: true },
};

const TABLE: PageCase = {
  name: 'טבלה עם שורת כותרת: מצרך, כמות, הערות',
  html: doc(
    'עוגת דבש',
    around(`<h1>עוגת דבש</h1><h2>רשימת מצרכים</h2><table class="tbl"><thead><tr><th>מצרך</th><th>כמות</th><th>הערות</th></tr></thead><tbody><tr><td>דבש</td><td>1 כוס</td><td></td></tr><tr><td>ביצים</td><td>4</td><td>בטמפרטורת החדר</td></tr><tr><td>קמח</td><td>3 כוסות</td><td>מנופה</td></tr></tbody></table><h2>אופן ההכנה</h2><ol>${li(['טורפים את הביצים והדבש.', 'מקפלים פנימה את הקמח.', 'אופים 50 דקות ב-160 מעלות.'])}</ol>`),
  ),
  want: { title: 'עוגת דבש', ingredients: ['1 כוס דבש', '4 ביצים בטמפרטורת החדר', '3 כוסות קמח מנופה'], steps: ['טורפים את הביצים והדבש.', 'מקפלים פנימה את הקמח.', 'אופים 50 דקות ב-160 מעלות.'], guessed: true },
};

const STEP_HEADS: PageCase = {
  name: '"שלב 1" ככותרת מעל כל שלב, ושאלות ככותרות',
  html: doc(
    'סושי ביתי בלי פחד | ימי שישי',
    around(`<h1>סושי ביתי בלי פחד</h1><p>זמן הכנה כולל: שעה ורבע | כמות: 4 סועדים</p><h2>אז מה צריך?</h2><ul>${li(['2 כוסות אורז לסושי', '4 כפות חומץ אורז', '10 דפי אצה', '200 גרם סלמון טרי'])}</ul><h2>אז איך מכינים?</h2><h3>שלב 1</h3><p>שוטפים את האורז ומבשלים 20 דקות.</p><h3>שלב 2</h3><p>מתבלים בחומץ ומצננים.</p><h3>שלב 3</h3><p>פורסים אורז על אצה, מניחים סלמון ומגלגלים.</p>`),
  ),
  want: { title: 'סושי ביתי בלי פחד', ingredients: ['2 כוסות אורז לסושי', '4 כפות חומץ אורז', '10 דפי אצה', '200 גרם סלמון טרי'], steps: ['שוטפים את האורז ומבשלים 20 דקות.', 'מתבלים בחומץ ומצננים.', 'פורסים אורז על אצה, מניחים סלמון ומגלגלים.'], servings: 4, prepMinutes: 75, guessed: true },
};

const NEWSLETTER: PageCase = {
  name: 'טופס הרשמה בין המצרכים להכנה, ותגובות עם כמויות אחרי ההכנה בלי כותרת מוכרת',
  html: doc(
    'תבשיל שעועית - אצל מירי במטבח',
    `${MENU}<main><h1>תבשיל שעועית</h1><h3><b>מרכיבים:</b></h3><ul>${li(['2 כוסות שעועית לבנה', '1 רסק עגבניות', '2 בצלים קצוצים', '1 כפית פפריקה מתוקה'])}</ul>
<div class="newsletter-box"><h3>רוצים עוד מתכונים?</h3><p>השאירו מייל ונשלח לכם 5 מתכונים במתנה</p><form><input type="email" placeholder="המייל שלך"><button>שלחו לי</button></form></div>
<h3><b>אופן ההכנה:</b></h3><ol>${li(['משרים את השעועית לילה.', 'מטגנים בצל, מוסיפים רסק ותבלינים.', 'מוסיפים את השעועית ומים ומבשלים 3 שעות.'])}</ol></main>
<section class="comments"><h3>מה חשבתם?</h3><div class="comment"><b>שולה</b><p>הוספתי 2 כפות סוכר ובישלתי עוד שעה. מומלץ!</p></div></section>${RELATED}${FOOTER}`,
  ),
  want: { title: 'תבשיל שעועית', ingredients: ['2 כוסות שעועית לבנה', '1 רסק עגבניות', '2 בצלים קצוצים', '1 כפית פפריקה מתוקה'], steps: ['משרים את השעועית לילה.', 'מטגנים בצל, מוסיפים רסק ותבלינים.', 'מוסיפים את השעועית ומים ומבשלים 3 שעות.'], guessed: true },
};

const TWO_TEXT: PageCase = {
  name: 'שני מתכונים באותו דף, בטקסט: לוקחים את הראשון בלבד',
  html: doc(
    'ערב פלאפל: פלאפל וטחינה ירוקה | שולחן פתוח',
    around(`<h1>ערב פלאפל: פלאפל וטחינה ירוקה</h1><h2>פלאפל</h2><h3>מצרכים</h3><ul>${li(['500 גרם חומוס מושרה', '1 צרור כוסברה', '4 שיני שום'])}</ul><h3>אופן ההכנה</h3><p>טוחנים הכול לתערובת גסה.</p><p>יוצרים כדורים ומטגנים בשמן עמוק 4 דקות.</p><h2>טחינה ירוקה</h2><h3>מצרכים</h3><ul>${li(['1 כוס טחינה גולמית', 'חצי צרור פטרוזיליה'])}</ul><h3>אופן ההכנה</h3><p>טוחנים הכול עם מים קרים.</p>`),
  ),
  want: { title: 'פלאפל', ingredients: ['500 גרם חומוס מושרה', '1 צרור כוסברה', '4 שיני שום'], steps: ['טוחנים הכול לתערובת גסה.', 'יוצרים כדורים ומטגנים בשמן עמוק 4 דקות.'], guessed: true },
};

const side = (name: string) => ({ '@type': 'Recipe', name, recipeYield: '2', recipeIngredient: ['1 ביצה', 'מלח'], recipeInstructions: 'מערבבים.' });
const TWO_LD: PageCase = {
  name: 'כמה מתכונים מלאים ב-JSON-LD: לוקחים את זה שעל שמו הדף',
  html: doc('מרק בצל צרפתי | ביסטרו ביתי', around('<h1>מרק בצל צרפתי</h1>'), ld([side('קרוטונים מהירים'), { ...side('מרק בצל צרפתי'), recipeYield: '6', recipeIngredient: ['1 ק"ג בצל', '1.5 ליטר ציר', '50 גרם חמאה'], recipeInstructions: ['מטגנים את הבצל בחמאה 40 דקות.', 'מוסיפים ציר ומבשלים חצי שעה.'] }, side('סלט עלים')])),
  want: { title: 'מרק בצל צרפתי', ingredients: ['1 ק"ג בצל', '1.5 ליטר ציר', '50 גרם חמאה'], steps: ['מטגנים את הבצל בחמאה 40 דקות.', 'מוסיפים ציר ומבשלים חצי שעה.'], servings: 6 },
};

const PRINT: PageCase = {
  name: 'דף להדפסה: בלי עיצוב ובלי תפריטים',
  html: `<html><head><title>הדפסת מתכון: מוקפץ ירקות</title></head><body onload="window.print()"><a href="javascript:window.close()">סגירה</a><h2>מוקפץ ירקות</h2><p>מנות: 3<br>זמן הכנה: 10 דקות<br>זמן בישול: 8 דקות</p><p><b>מצרכים</b></p><p>1 כרוב קטן<br>2 גזרים<br>3 כפות רוטב סויה<br>1 כף שמן שומשום</p><p><b>הוראות הכנה</b></p><p>חותכים את הירקות לרצועות.<br>מקפיצים בשמן 8 דקות.<br>מוסיפים סויה ומגישים.</p><hr><p>המתכון הודפס מאתר מוקפצים בע"מ, https://x.example/r/5</p></body></html>`,
  want: { title: 'מוקפץ ירקות', ingredients: ['1 כרוב קטן', '2 גזרים', '3 כפות רוטב סויה', '1 כף שמן שומשום'], steps: ['חותכים את הירקות לרצועות.', 'מקפיצים בשמן 8 דקות.', 'מוסיפים סויה ומגישים.'], servings: 3, prepMinutes: 10, cookMinutes: 8, guessed: true },
};

const VALUE_FIRST: PageCase = {
  name: 'פרטים בזוגות: הערך מעל והתווית מתחתיו',
  html: doc(
    'דג אפוי בתנור | ים תיכון',
    around(`<h1>דג אפוי בתנור</h1><div class="facts">${[['15 דק׳', 'זמן עבודה'], ['25 דק׳', 'זמן אפייה'], ['4', 'מנות'], ['קל', 'רמת קושי'], ['פרווה', 'כשרות']].map(([v, l]) => `<div class="fact"><div class="v">${v}</div><div class="l">${l}</div></div>`).join('')}</div><h2>מצרכים</h2><ul>${li(['4 פילה דניס', '2 עגבניות', '3 כפות שמן זית', 'מיץ מלימון אחד'])}</ul><h2>אופן ההכנה</h2><ul>${li(['פורסים את העגבניות ומסדרים בתבנית.', 'מניחים מעל את הדג, יוצקים שמן ולימון.', 'אופים 25 דקות ב-200 מעלות.'])}</ul>`),
  ),
  want: { title: 'דג אפוי בתנור', ingredients: ['4 פילה דניס', '2 עגבניות', '3 כפות שמן זית', 'מיץ מלימון אחד'], steps: ['פורסים את העגבניות ומסדרים בתבנית.', 'מניחים מעל את הדג, יוצקים שמן ולימון.', 'אופים 25 דקות ב-200 מעלות.'], servings: 4, prepMinutes: 15, cookMinutes: 25, guessed: true },
};

const ENGLISH: PageCase = {
  name: 'דף באנגלית עם מידות כפולות',
  html: doc(
    'Best Lemon Loaf - Sunny Oven',
    '<h1>Best Lemon Loaf</h1><p>Jump to Recipe</p><h3>Ingredients</h3><p>US Customary | Metric</p>',
    `<meta property="og:site_name" content="Sunny Oven">${ld(
      graph('Best Lemon Loaf', {
        '@type': 'Recipe',
        name: 'Best Lemon Loaf',
        recipeYield: ['10', '10 slices'],
        prepTime: 'PT15M',
        cookTime: 'PT50M',
        recipeIngredient: ['1 1/2 cups (190g) all-purpose flour', '2 teaspoons baking powder', '1/2 cup (115g) unsalted butter, softened', '2 large eggs', 'zest &amp; juice of 1 lemon'],
        recipeInstructions: [{ '@type': 'HowToSection', name: 'Make the batter', itemListElement: howTo(['Preheat the oven to 350&#176;F (175&#176;C).', 'Whisk everything together.']) }, { '@type': 'HowToSection', name: 'Bake', itemListElement: howTo(['Bake for 50 minutes and let it cool.']) }],
      }),
    )}`,
  ),
  want: { title: 'Best Lemon Loaf', ingredients: ['1 1/2 cups (190g) all-purpose flour', '2 teaspoons baking powder', '1/2 cup (115g) unsalted butter, softened', '2 large eggs', 'zest & juice of 1 lemon'], steps: ['Make the batter: Preheat the oven to 350°F (175°C).', 'Whisk everything together.', 'Bake: Bake for 50 minutes and let it cool.'], servings: 10, prepMinutes: 15, cookMinutes: 50 },
};

const NEXT_DATA: PageCase = {
  name: 'אתר שנבנה בדפדפן: המתכון רק בנתונים של __NEXT_DATA__',
  html: doc(
    'סלט כרוב סגול | קופסת אוכל',
    `<div id="__next"><div class="spinner"></div></div><script id="__NEXT_DATA__" type="application/json">${json({ props: { pageProps: { menu: [{ title: 'סלטים', href: '/s' }], recipe: { id: 8, title: 'סלט כרוב סגול', servings: 5, prepTime: 20, ingredients: [{ amount: 1, unit: '', name: 'כרוב סגול קטן' }, { amount: 3, unit: 'כפות', name: 'מיונז' }, { amount: '1/2', unit: 'כוס', name: 'חמוציות' }], instructions: [{ text: 'קוצצים את הכרוב דק.' }, { text: 'מערבבים עם שאר המצרכים ומצננים שעה.' }] } } }, page: '/recipe/[id]', buildId: 'x1' })}</script>`,
  ),
  want: { title: 'סלט כרוב סגול', ingredients: ['1 כרוב סגול קטן', '3 כפות מיונז', '1/2 כוס חמוציות'], steps: ['קוצצים את הכרוב דק.', 'מערבבים עם שאר המצרכים ומצננים שעה.'], servings: 5, prepMinutes: 20, guessed: true },
};

const TABS: PageCase = {
  name: 'לשוניות: הכותרות ביחד למעלה, והתוכן מתחתיהן בלי כותרות',
  html: doc(
    'פלפלים ממולאים | הסיר החם',
    around(`<h1>פלפלים ממולאים</h1><div class="recipe-tabs"><ul class="tabs-nav"><li class="active"><a href="#tab-ingredients">מצרכים</a></li><li><a href="#tab-preparation">אופן הכנה</a></li><li><a href="#tab-tips">טיפים</a></li></ul><div id="tab-ingredients" class="tab-pane active"><ul>${li(['8 פלפלים', '500 גרם בשר טחון', 'כוס אורז', '1 קופסת עגבניות מרוסקות'])}</ul></div><div id="tab-preparation" class="tab-pane" style="display:none"><ol>${li(['מערבבים בשר ואורז וממלאים את הפלפלים.', 'מסדרים בסיר, יוצקים עגבניות ומים.', 'מבשלים שעה וחצי.'])}</ol></div></div>`),
  ),
  want: { title: 'פלפלים ממולאים', ingredients: ['8 פלפלים', '500 גרם בשר טחון', 'כוס אורז', '1 קופסת עגבניות מרוסקות'], steps: ['מערבבים בשר ואורז וממלאים את הפלפלים.', 'מסדרים בסיר, יוצקים עגבניות ומים.', 'מבשלים שעה וחצי.'], guessed: true },
};

const LD_ONLY_NAMES: PageCase = {
  name: 'דף של קטגוריה: הרבה מתכונים בלי אף אחד מלא',
  html: doc('מתכונים לעוגות | אופים ביחד', `${MENU}<h1>מתכונים לעוגות</h1>${['עוגת שמרים', 'עוגת גבינה', 'עוגת תפוזים'].map((t) => `<article><h2><a>${t}</a></h2><p>זמן הכנה: 20 דקות</p><p>8 מנות</p><a>למתכון המלא</a></article>`).join('')}${FOOTER}`, ld({ '@type': 'ItemList', itemListElement: ['עוגת שמרים', 'עוגת גבינה'].map((name, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Recipe', name, image: '/a.jpg', totalTime: 'PT20M' } })) })),
  want: null,
};

const NEWS: PageCase = {
  name: 'כתבה על מחירים שיש בה המילים מצרכים והכנה',
  html: doc('כמה עולה סל קניות לחג? | חדשות לדוגמה', `${MENU}<article><h1>כמה עולה סל קניות לחג?</h1><p>בדקנו 3 רשתות ו-12 מוצרים.</p><h2>המצרכים</h2><p>1 ק"ג תפוחים עלה 9 שקלים, ו-2 ליטר חלב עלו 13 שקלים.</p><p>3 רשתות העלו מחירים.</p><h2>הכנה לחג</h2><p>ההכנות בעיצומן, ומחר צפויים עומסים בכבישים.</p></article>${COMMENTS}`),
  want: null,
};

const REVIEW: PageCase = {
  name: 'ביקורת על מסעדה',
  html: doc('ביקורת: 4 מנות וקינוח אחד', `${MENU}<h1>ביקורת: 4 מנות וקינוח אחד</h1><p>הזמנו 2 כוסות יין, 3 לחמניות ומנה של דג. הכנה מוקפדת, שירות איטי.</p><p>מחיר: 320 שקלים.</p>${COMMENTS}${FOOTER}`),
  want: null,
};

const LD_NO_STEPS: PageCase = {
  name: 'JSON-LD בלי שלבים, וההכנה בטקסט',
  html: doc(
    'ריבת תותים',
    around(`<h1>ריבת תותים</h1><h2>מצרכים</h2><ul>${li(['1 ק"ג תותים', '700 גרם סוכר', 'מיץ מלימון אחד'])}</ul><h2>אופן ההכנה</h2><p>מערבבים תותים וסוכר ומשהים לילה.</p><p>מבשלים 40 דקות על אש קטנה, מוסיפים לימון ומעבירים לצנצנות.</p>`),
    ld({ '@type': 'Recipe', name: 'ריבת תותים', recipeYield: '3 צנצנות', recipeIngredient: ['1 ק"ג תותים', '700 גרם סוכר', 'מיץ מלימון אחד'], recipeInstructions: '' }),
  ),
  want: { title: 'ריבת תותים', ingredients: ['1 ק"ג תותים', '700 גרם סוכר', 'מיץ מלימון אחד'], steps: ['מערבבים תותים וסוכר ומשהים לילה.', 'מבשלים 40 דקות על אש קטנה, מוסיפים לימון ומעבירים לצנצנות.'], servings: 3, guessed: true },
};

export const PAGES: PageCase[] = [
  WPRM, TASTY, MEDIAVINE, CARD_BLOCK, ZIP, EASY, ELEMENTOR, GUTENBERG, BLOGSPOT_BR, BLOGSPOT_DIV, WIX, WIX_JSON, ASPNET, PORTAL_BROKEN, PORTAL_ARTICLE, ONE_STRING, HTML_STEPS, AMP,
  NUMBERS_APART, DT_GROUPS, DIV_CELLS, DIV_NAME_FIRST, TABLE, STEP_HEADS, NEWSLETTER, TWO_TEXT, TWO_LD, PRINT, VALUE_FIRST, ENGLISH, NEXT_DATA, TABS, LD_ONLY_NAMES, NEWS, REVIEW, LD_NO_STEPS,
];

/* ---------- הקבוצה השנייה: נכתבה אחרי שהראשונה כבר עברה, ונקראה לראשונה בלי שום תיקון ---------- */

const CARD_NO_LD: PageCase = {
  name: 'כרטיס של WP Recipe Maker בלי JSON-LD, עם ציוד, הערות וערכים תזונתיים',
  html: doc(
    'קיש בצל ותימין - מאפים של שבת',
    around(`<h1 class="entry-title">קיש בצל ותימין</h1><p>קיש קלאסי, מוכן ב-3 שלבים.</p><div class="wprm-recipe-container"><div class="wprm-recipe"><h2 class="wprm-recipe-name">קיש בצל ותימין</h2>
<div class="wprm-recipe-block-container"><span class="wprm-recipe-details-label wprm-recipe-prep-time-label">הכנה </span><span class="wprm-recipe-time"><span class="wprm-recipe-details wprm-recipe-details-minutes">25</span> <span class="wprm-recipe-details-unit">דקות</span></span></div>
<div class="wprm-recipe-block-container"><span class="wprm-recipe-details-label">אפייה </span><span><span>1</span> <span>שעה</span> <span>5</span> <span>דקות</span></span></div>
<div class="wprm-recipe-block-container"><span class="wprm-recipe-details-label">כמות </span><span class="wprm-recipe-servings">8</span> <span class="wprm-recipe-servings-unit">מנות</span></div>
<div class="wprm-recipe-equipment-container"><h3>ציוד</h3><ul><li>1 תבנית פאי 26 ס"מ</li><li>2 קערות</li></ul></div>
<div class="wprm-recipe-ingredients-container"><h3>מרכיבים</h3><div class="wprm-recipe-ingredient-group"><h4 class="wprm-recipe-group-name">בצק</h4><ul>${wprmItem('1½', 'כוסות', 'קמח')}${wprmItem('100', 'גרם', 'חמאה', 'קרה, בקוביות')}</ul></div><div class="wprm-recipe-ingredient-group"><h4 class="wprm-recipe-group-name">מילוי</h4><ul>${wprmItem('4', '', 'בצלים', 'פרוסים דק')}${wprmItem('3', '', 'ביצים')}${wprmItem('250', 'מ"ל', 'שמנת לבישול')}${wprmItem('', '', 'עלי תימין')}</ul></div></div>
<div class="wprm-recipe-instructions-container"><h3>הוראות</h3><div class="wprm-recipe-instruction-group"><ul><li><div class="wprm-recipe-instruction-text">מעבדים קמח וחמאה, מרפדים תבנית ומצננים חצי שעה.</div><div class="wprm-recipe-instruction-media"><img src="1.jpg"></div></li><li><div class="wprm-recipe-instruction-text">מטגנים את הבצל לאט עד שהוא מתקרמל.</div></li><li><div class="wprm-recipe-instruction-text">טורפים ביצים, שמנת ותימין, מפזרים את הבצל ויוצקים מעל. אופים 50 דקות.</div></li></ul></div></div>
<div class="wprm-recipe-notes-container"><h3>הערות</h3><div class="wprm-recipe-notes">אפשר להקפיא את הבצק עד חודש.</div></div>
<div class="wprm-nutrition-label-container"><h3>ערכים תזונתיים</h3><span>קלוריות: 310kcal</span> <span>פחמימות: 24g</span></div></div></div>`),
  ),
  want: {
    title: 'קיש בצל ותימין',
    ingredients: ['בצק:', '1½ כוסות קמח', '100 גרם חמאה קרה, בקוביות', 'מילוי:', '4 בצלים פרוסים דק', '3 ביצים', '250 מ"ל שמנת לבישול', 'עלי תימין'],
    steps: ['מעבדים קמח וחמאה, מרפדים תבנית ומצננים חצי שעה.', 'מטגנים את הבצל לאט עד שהוא מתקרמל.', 'טורפים ביצים, שמנת ותימין, מפזרים את הבצל ויוצקים מעל. אופים 50 דקות.'],
    servings: 8,
    prepMinutes: 25,
    cookMinutes: 65,
    notes: 'אפשר להקפיא את הבצק עד חודש.',
    guessed: true,
  },
};

const HRECIPE: PageCase = {
  name: 'hRecipe: סימון ישן לפי שמות של class, והתוויות באנגלית',
  html: doc(
    'סלט תפוחי אדמה חם &laquo; המחברת של אורה',
    around(`<h2 class="posttitle">סלט תפוחי אדמה חם</h2><div class="hrecipe"><div class="item"><h3 class="fn">סלט תפוחי אדמה חם</h3></div><p>Prep time: <span class="preptime">20 min</span><br>Cook time: <span class="cooktime">25 min</span><br>Yield: <span class="yield">6 servings</span></p><h4>Ingredients</h4><ul class="ingredients"><li class="ingredient">1 ק"ג תפוחי אדמה קטנים</li><li class="ingredient">3 מלפפונים חמוצים</li><li class="ingredient">2 כפות חרדל דיז'ון</li><li class="ingredient">¼ כוס שמן זית</li></ul><h4>Instructions</h4><ol class="instructions"><li>מבשלים את תפוחי האדמה בקליפתם עד שהם רכים.</li><li>חוצים, מוסיפים מלפפונים קצוצים ומערבבים עם החרדל והשמן.</li></ol></div>`),
  ),
  want: { title: 'סלט תפוחי אדמה חם', ingredients: ['1 ק"ג תפוחי אדמה קטנים', '3 מלפפונים חמוצים', "2 כפות חרדל דיז'ון", '¼ כוס שמן זית'], steps: ['מבשלים את תפוחי האדמה בקליפתם עד שהם רכים.', 'חוצים, מוסיפים מלפפונים קצוצים ומערבבים עם החרדל והשמן.'], servings: 6, prepMinutes: 20, cookMinutes: 25, guessed: true },
};

const mso = (t: string) => `<p class="MsoNormal" dir="RTL" style="margin:0cm 0cm 0pt; line-height:150%"><span lang="HE" style="font-family:&quot;Arial&quot;,&quot;sans-serif&quot;; font-size:14pt">${t}<o:p></o:p></span></p>`;
const msoLi = (t: string) => `<p class="MsoListParagraph" dir="RTL" style="mso-list:l0 level1 lfo1"><!--[if !supportLists]--><span style="font-family:Symbol">·<span style="font:7pt &quot;Times New Roman&quot;">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; </span></span><!--[endif]--><span lang="HE">${t}<o:p></o:p></span></p>`;
const WORD: PageCase = {
  name: 'טקסט שהודבק מ-Word: תבליטים כתווים, ותגיות o:p',
  html: doc(
    'רולדת תותים וקצפת | הבלוג של ורד',
    around(`<h1>רולדת תותים וקצפת</h1><div class="entry">${mso('הרולדה הזאת תמיד מצליחה לי.')}${mso('<b>המצרכים הדרושים:</b>')}${mso('<u>לטורט:</u>')}${['5 ביצים מופרדות', '5 כפות סוכר', '4 כפות קמח'].map(msoLi).join('')}${mso('<u>למילוי:</u>')}${['1 מיכל שמנת להקצפה', '2 כפות אבקת סוכר', 'סלסלת תותים'].map(msoLi).join('')}${mso('&nbsp;')}${mso('<b>אופן ההכנה:</b>')}${mso('מקציפים חלבונים וסוכר, מקפלים פנימה חלמונים וקמח.')}${mso('אופים בתבנית גדולה 12 דקות ב-180 מעלות, ומגלגלים בעודה חמה.')}${mso('מקציפים את השמנת עם אבקת הסוכר, פותחים, ממלאים עם התותים ומגלגלים שוב.')}${mso('&nbsp;')}${mso('שיהיה בתאבון, ורד')}</div>`),
  ),
  want: {
    title: 'רולדת תותים וקצפת',
    ingredients: ['לטורט:', '5 ביצים מופרדות', '5 כפות סוכר', '4 כפות קמח', 'למילוי:', '1 מיכל שמנת להקצפה', '2 כפות אבקת סוכר', 'סלסלת תותים'],
    steps: ['מקציפים חלבונים וסוכר, מקפלים פנימה חלמונים וקמח.', 'אופים בתבנית גדולה 12 דקות ב-180 מעלות, ומגלגלים בעודה חמה.', 'מקציפים את השמנת עם אבקת הסוכר, פותחים, ממלאים עם התותים ומגלגלים שוב.'],
    guessed: true,
  },
};

const PRE_LINE: PageCase = {
  name: 'טקסט אחד עם ירידות שורה ואימוג׳י, בלי שום תגית בפנים',
  html: doc(
    'פנקייק בננה בלי סוכר | בוקר טוב',
    `<div class="top"><a href="/">בוקר טוב</a></div><h1>פנקייק בננה בלי סוכר</h1><div class="post-text" style="white-space: pre-line;">🍌 פנקייק שהילדים מכינים לבד

🛒 מה צריך:
🥚 2 ביצים
🍌 2 בננות בשלות
🥣 חצי כוס קמח כוסמין
✨ כפית אבקת אפייה

👩‍🍳 איך מכינים:
1️⃣ מועכים את הבננות ומערבבים עם הביצים
2️⃣ מוסיפים קמח ואבקת אפייה
3️⃣ מטגנים כף מהבלילה במחבת חמה, דקה מכל צד

בתאבון! ❤️
#פנקייק #ילדים #ארוחתבוקר</div><div class="likes"><span>41 לייקים</span></div>`,
  ),
  want: { title: 'פנקייק בננה בלי סוכר', ingredients: ['2 ביצים', '2 בננות בשלות', 'חצי כוס קמח כוסמין', 'כפית אבקת אפייה'], steps: ['מועכים את הבננות ומערבבים עם הביצים', 'מוסיפים קמח ואבקת אפייה', 'מטגנים כף מהבלילה במחבת חמה, דקה מכל צד'], guessed: true },
};

const THREE_COLUMNS: PageCase = {
  name: 'טבלה עם משקל ונפח בעמודות נפרדות, וגם השלבים בטבלה',
  html: doc(
    'לחם שיפון | מאפייה ביתית',
    around(`<h1>לחם שיפון</h1><h2>המרכיבים</h2><figure class="wp-block-table"><table><tbody><tr><td><strong>מרכיב</strong></td><td><strong>משקל</strong></td><td><strong>נפח</strong></td></tr><tr><td>קמח שיפון</td><td>300 גרם</td><td>2 כוסות</td></tr><tr><td>קמח לבן</td><td>200 גרם</td><td>1.5 כוסות</td></tr><tr><td>מים</td><td>350 גרם</td><td>1.5 כוסות</td></tr><tr><td>מלח</td><td>10 גרם</td><td>2 כפיות</td></tr></tbody></table></figure><h2>שלבי ההכנה</h2><table><tbody>${['מערבבים את כל המרכיבים בקערה גדולה.', 'מתפיחים שעתיים ומעצבים כיכר.', 'אופים 45 דקות ב-220 מעלות, עם קערית מים בתחתית התנור.'].map((t, i) => `<tr><td>${i + 1}</td><td>${t}</td></tr>`).join('')}</tbody></table>`),
  ),
  want: { title: 'לחם שיפון', ingredients: ['300 גרם קמח שיפון (2 כוסות)', '200 גרם קמח לבן (1.5 כוסות)', '350 גרם מים (1.5 כוסות)', '10 גרם מלח (2 כפיות)'], steps: ['מערבבים את כל המרכיבים בקערה גדולה.', 'מתפיחים שעתיים ומעצבים כיכר.', 'אופים 45 דקות ב-220 מעלות, עם קערית מים בתחתית התנור.'], guessed: true },
};

const ALTERNATING: PageCase = {
  name: 'לכל חלק מצרכים והכנה משלו, זה אחר זה',
  html: doc(
    'עוגת אופרה ביתית – ממתקים',
    around(`<h1>עוגת אופרה ביתית</h1><p>חלוקה נוחה לשני ימים.</p><h2>בסיס השקדים</h2><h3>מצרכים:</h3><ul>${li(['150 גרם שקדים טחונים', '4 ביצים', '100 גרם אבקת סוכר'])}</ul><h3>הכנה:</h3><ol>${li(['טורפים הכול לבלילה אחידה.', 'משטחים בתבנית ואופים 10 דקות.'])}</ol><h2>קרם הקפה</h2><h3>מצרכים:</h3><ul>${li(['200 גרם חמאה רכה', '3 חלמונים', '2 כפות קפה נמס'])}</ul><h3>הכנה:</h3><ol>${li(['מקציפים את החמאה עם החלמונים.', 'מוסיפים את הקפה ומורחים על הבסיס.'])}</ol>`),
  ),
  want: {
    title: 'עוגת אופרה ביתית',
    ingredients: ['בסיס השקדים:', '150 גרם שקדים טחונים', '4 ביצים', '100 גרם אבקת סוכר', 'קרם הקפה:', '200 גרם חמאה רכה', '3 חלמונים', '2 כפות קפה נמס'],
    steps: ['בסיס השקדים: טורפים הכול לבלילה אחידה.', 'משטחים בתבנית ואופים 10 דקות.', 'קרם הקפה: מקציפים את החמאה עם החלמונים.', 'מוסיפים את הקפה ומורחים על הבסיס.'],
    guessed: true,
  },
};

const PARAGRAPHS: PageCase = {
  name: 'מדור בעיתון: כל המצרכים בפסקה אחת וכל ההכנה בפסקה אחת',
  html: doc(
    'המתכון של השבוע: ניוקי סולת ברוטב חמאה | עיתון הכפר',
    around(`<h1>המתכון של השבוע: ניוקי סולת ברוטב חמאה</h1><p class="byline">מאת: כתבת האוכל | 5.6.2021</p><p>מנה איטלקית צנועה מחומרים שיש בכל בית.</p><p><b>המצרכים:</b> ליטר חלב, 250 גרם סולת, 2 חלמונים, 80 גרם חמאה, חצי כפית אגוז מוסקט, מלח.</p><p><b>אופן ההכנה:</b> מביאים את החלב לרתיחה ומוסיפים את הסולת בזרם דק תוך כדי ערבוב. מסירים מהאש, מוסיפים חלמונים ומחצית מהחמאה ומשטחים על מגש. מצננים שעה, קורצים עיגולים, מסדרים בתבנית ואופים 20 דקות עם שאר החמאה.</p><p>הכותבת היא בעלת סדנאות בישול.</p>`),
  ),
  want: { title: 'ניוקי סולת ברוטב חמאה', ingredients: ['ליטר חלב', '250 גרם סולת', '2 חלמונים', '80 גרם חמאה', 'חצי כפית אגוז מוסקט', 'מלח'], steps: ['מביאים את החלב לרתיחה ומוסיפים את הסולת בזרם דק תוך כדי ערבוב.', 'מסירים מהאש, מוסיפים חלמונים ומחצית מהחמאה ומשטחים על מגש.', 'מצננים שעה, קורצים עיגולים, מסדרים בתבנית ואופים 20 דקות עם שאר החמאה.'], guessed: true },
};

const DETAILS_TAG: PageCase = {
  name: 'אקורדיון: כפתור שפותח כל חלק',
  html: doc(
    'חריימה חריף | הדגים של שימי',
    `${MENU}<h1>חריימה חריף</h1><div class="accordion"><div class="accordion-item"><h2 class="accordion-header"><button class="accordion-button" type="button" data-bs-toggle="collapse" data-bs-target="#c1">מצרכים</button></h2><div id="c1" class="accordion-collapse collapse show"><div class="accordion-body"><ul>${li(['6 פרוסות דג לוקוס', '8 שיני שום', '3 כפות פפריקה חריפה', '½ כוס שמן', '1 לימון'])}</ul></div></div></div>
<div class="accordion-item"><h2 class="accordion-header"><button class="accordion-button collapsed" type="button" data-bs-target="#c2">אופן ההכנה</button></h2><div id="c2" class="accordion-collapse collapse"><div class="accordion-body"><ol>${li(['מטגנים את השום בשמן ומוסיפים את הפפריקה.', 'מוסיפים כוס מים ומביאים לרתיחה.', 'מניחים את הדג, סוחטים לימון ומבשלים 15 דקות.'])}</ol></div></div></div></div>${FOOTER}`,
  ),
  want: { title: 'חריימה חריף', ingredients: ['6 פרוסות דג לוקוס', '8 שיני שום', '3 כפות פפריקה חריפה', '½ כוס שמן', '1 לימון'], steps: ['מטגנים את השום בשמן ומוסיפים את הפפריקה.', 'מוסיפים כוס מים ומביאים לרתיחה.', 'מניחים את הדג, סוחטים לימון ומבשלים 15 דקות.'], guessed: true },
};

const GROUP_STRINGS: PageCase = {
  name: 'JSON-LD שבו כל קבוצה היא מחרוזת אחת עם ירידות שורה',
  html: doc(
    'פיצה משפחתית',
    around('<h1>פיצה משפחתית</h1>'),
    ld({ '@context': 'https://schema.org/', '@type': ['Recipe'], name: 'מתכון לפיצה משפחתית', recipeYield: { '@type': 'QuantitativeValue', value: '2 מגשים' }, prepTime: 'PT1H30M', cookTime: '', totalTime: '', recipeIngredient: ['לבצק:\n1 ק"ג קמח\n2 כפיות שמרים\n600 מ"ל מים', 'לרוטב:\n1 קופסת עגבניות\n3 שיני שום\n', ''], recipeInstructions: [{ '@type': 'HowToStep', text: 'לשים בצק ומתפיחים שעה.\nמרדדים לשני עיגולים.' }, { '@type': 'HowToStep', text: 'מורחים רוטב ואופים ב-250 מעלות 9 דקות.' }], aggregateRating: { '@type': 'AggregateRating', ratingValue: '4.8', ratingCount: '31' } }),
  ),
  want: { title: 'פיצה משפחתית', ingredients: ['לבצק:', '1 ק"ג קמח', '2 כפיות שמרים', '600 מ"ל מים', 'לרוטב:', '1 קופסת עגבניות', '3 שיני שום'], steps: ['לשים בצק ומתפיחים שעה.', 'מרדדים לשני עיגולים.', 'מורחים רוטב ואופים ב-250 מעלות 9 דקות.'], servings: 2, prepMinutes: 90 },
};

const FORUM: PageCase = {
  name: 'פורום ותיק: ההודעה הראשונה היא המתכון, והתגובות מדברות על כמויות',
  html: `<HTML><HEAD><TITLE>עוגיות תמרים מגולגלות - פורום בישול ואפייה</TITLE><META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=windows-1255"></HEAD><BODY dir=rtl><TABLE class=tborder width="100%"><TR><TD class=alt1><A href="index.php">פורומים</A> &gt; <A href="f.php?f=3">בישול ואפייה</A></TD></TR></TABLE>
<TABLE class=tborder><TR><TD class=alt2 width=175>מיקי44<BR>חברה ותיקה<BR>הודעות: 1,204</TD><TD class=alt1><DIV class=smallfont><STRONG>עוגיות תמרים מגולגלות</STRONG></DIV><HR>שלום לכולן, הבטחתי אז הנה<BR><BR><U>מצרכים</U><BR>3 כוסות קמח<BR>200 גרם מרגרינה<BR>חצי כוס מיץ תפוזים<BR>400 גרם ממרח תמרים<BR><BR><U>הכנה</U><BR>ללוש בצק מהקמח, המרגרינה והמיץ<BR>לחלק ל-3, לרדד ולמרוח תמרים<BR>לגלגל, לחתוך ולאפות 25 דקות ב-180<BR><BR>מקווה שתאהבו<BR>_________________<BR>מיקי</TD></TR></TABLE>
<TABLE class=tborder><TR><TD class=alt2>רוניתוש<BR>הודעות: 88</TD><TD class=alt1>תודה!! אפשר 150 גרם חמאה במקום?</TD></TR></TABLE></BODY></HTML>`,
  want: { title: 'עוגיות תמרים מגולגלות', ingredients: ['3 כוסות קמח', '200 גרם מרגרינה', 'חצי כוס מיץ תפוזים', '400 גרם ממרח תמרים'], steps: ['ללוש בצק מהקמח, המרגרינה והמיץ', 'לחלק ל-3, לרדד ולמרוח תמרים', 'לגלגל, לחתוך ולאפות 25 דקות ב-180'], guessed: true },
};

const SHOP: PageCase = {
  name: 'אתר של רשת מזון: מצרכים עם "הוסף לסל" ומחירים',
  html: doc(
    'פסטה ברוקולי וגבינה | סופר לדוגמה',
    `${MENU}<h1>פסטה ברוקולי וגבינה</h1><ul class="info"><li><b>4</b> סועדים</li><li><b>25</b> דקות</li><li>חלבי</li></ul><section class="recipe-ingredients"><h2>המצרכים</h2><ul>${[['500 גרם', 'פסטה פנה', '6.90'], ['1', 'ברוקולי', '12.50'], ['200 גרם', 'גבינת פרמזן', '24.90'], ['3 כפות', 'שמן זית', '']].map(([q, n, price]) => `<li class="product"><span class="amount">${q}</span> <a href="/product/${price}" class="product-name">${n}</a>${price && `<div class="product-actions"><span class="price">₪${price}</span><button>הוסף לסל</button></div>`}</li>`).join('')}</ul><button>הוסף הכול לסל</button></section>
<section class="recipe-steps"><h2>אופן ההכנה</h2><div class="step-item"><span class="step-num">01</span><div>מבשלים את הפסטה במים מומלחים.</div></div><div class="step-item"><span class="step-num">02</span><div>מאדים את הברוקולי 6 דקות.</div></div><div class="step-item"><span class="step-num">03</span><div>מערבבים הכול עם שמן זית ופרמזן.</div></div></section><section><h2>אולי תאהבו גם</h2><a>פסטה פטריות</a></section>${FOOTER}`,
  ),
  want: { title: 'פסטה ברוקולי וגבינה', ingredients: ['500 גרם פסטה פנה', '1 ברוקולי', '200 גרם גבינת פרמזן', '3 כפות שמן זית'], steps: ['מבשלים את הפסטה במים מומלחים.', 'מאדים את הברוקולי 6 דקות.', 'מערבבים הכול עם שמן זית ופרמזן.'], servings: 4, prepMinutes: 25, guessed: true },
};

const NO_LIST_WORD: PageCase = {
  name: 'אין מילה "מצרכים": רק "לקציצות" ו"לרוטב" מודגשים מעל הרשימות',
  html: doc(
    'קציצות דגים ברוטב עגבניות - יום יום במטבח',
    around(`<h1>קציצות דגים ברוטב עגבניות</h1><p>הקציצות האלה מתאימות גם לילדים.</p><p><strong>לקציצות</strong></p><ul>${li(['600 גרם פילה בקלה טחון', '1 ביצה', '3 כפות פירורי לחם'])}</ul><p><strong>לרוטב</strong></p><ul>${li(['1 קופסה עגבניות מרוסקות', '4 שיני שום', 'חצי כוס מים'])}</ul><p><strong>ההכנה</strong></p><p>מערבבים את חומרי הקציצות ומצננים 20 דקות.</p><p>מטגנים שום, מוסיפים עגבניות ומים ומביאים לרתיחה.</p><p>יוצרים קציצות, מניחים ברוטב ומבשלים חצי שעה.</p>`),
  ),
  want: { title: 'קציצות דגים ברוטב עגבניות', ingredients: ['לקציצות:', '600 גרם פילה בקלה טחון', '1 ביצה', '3 כפות פירורי לחם', 'לרוטב:', '1 קופסה עגבניות מרוסקות', '4 שיני שום', 'חצי כוס מים'], steps: ['מערבבים את חומרי הקציצות ומצננים 20 דקות.', 'מטגנים שום, מוסיפים עגבניות ומים ומביאים לרתיחה.', 'יוצרים קציצות, מניחים ברוטב ומבשלים חצי שעה.'], guessed: true },
};

const NO_STEPS_WORD: PageCase = {
  name: 'אין כותרת להכנה: אחרי הרשימה פשוט מתחילים',
  html: doc(
    'גרנולה ביתית | תמר אופה',
    around(`<h1>גרנולה ביתית</h1><p>צנצנת אחת מחזיקה אצלנו שבוע.</p><h3>מצרכים לצנצנת גדולה</h3><ul>${li(['3 כוסות שיבולת שועל', 'כוס אגוזים קצוצים', '1/3 כוס מייפל', '1/4 כוס שמן קוקוס'])}</ul><ol>${li(['מחממים תנור ל-160 מעלות.', 'מערבבים את כל המצרכים ומשטחים על תבנית.', 'אופים 25 דקות ומערבבים באמצע.', 'מצננים לגמרי לפני שמעבירים לצנצנת.'])}</ol><p>נשמח לראות תמונות!</p>`),
  ),
  want: { title: 'גרנולה ביתית', ingredients: ['3 כוסות שיבולת שועל', 'כוס אגוזים קצוצים', '1/3 כוס מייפל', '1/4 כוס שמן קוקוס'], steps: ['מחממים תנור ל-160 מעלות.', 'מערבבים את כל המצרכים ומשטחים על תבנית.', 'אופים 25 דקות ומערבבים באמצע.', 'מצננים לגמרי לפני שמעבירים לצנצנת.'], notes: 'לצנצנת גדולה', guessed: true },
};

const RDFA: PageCase = {
  name: 'RDFa: property במקום itemprop',
  html: doc(
    'מרק כתום לתינוקות | בית ותינוק',
    around(`<div vocab="https://schema.org/" typeof="Recipe"><h1 property="name">מרק כתום לתינוקות</h1><img property="image" src="/s.jpg"><meta property="prepTime" content="PT10M"><meta property="cookTime" content="PT35M"><span property="recipeYield">5 מנות קטנות</span><ul><li property="recipeIngredient">2 גזרים</li><li property="recipeIngredient">1 בטטה</li><li property="recipeIngredient">3 כוסות מים</li></ul><div property="recipeInstructions"><p>קולפים וחותכים את הירקות.</p><p>מבשלים 35 דקות וטוחנים חלק.</p></div></div>`),
  ),
  want: { title: 'מרק כתום לתינוקות', ingredients: ['2 גזרים', '1 בטטה', '3 כוסות מים'], steps: ['קולפים וחותכים את הירקות.', 'מבשלים 35 דקות וטוחנים חלק.'], servings: 5, prepMinutes: 10, cookMinutes: 35 },
};

const LETTERS: PageCase = {
  name: 'שלבים ממוספרים באותיות, וזמנים בצורה 00:20',
  html: doc(
    "צ'ולנט של שבת :: מטבח חסידי",
    `${MENU}<div id="recipe"><h1>צ'ולנט של שבת</h1><table class="rdata"><tr><th>זמן הכנה</th><td>00:20</td><th>זמן בישול</th><td>12:00</td></tr><tr><th>מנות</th><td>10</td><th>סוג</th><td>בשרי</td></tr></table><h2>רכיבים</h2><ul>${li(["1 ק\"ג בשר שריר", '2 כוסות שעועית', '1 כוס גריסי פנינה', '8 תפוחי אדמה', '2 כפות דבש'])}</ul><h2>דרך ההכנה</h2><p>א. משרים את השעועית והגריסים לילה.</p><p>ב. מסדרים בסיר גדול תפוחי אדמה, בשר, שעועית וגריסים.</p><p>ג. מכסים במים, מוסיפים דבש ותבלינים ומביאים לרתיחה.</p><p>ד. מעבירים לפלטה עד למחרת.</p></div>${COMMENTS}`,
  ),
  want: { title: "צ'ולנט של שבת", ingredients: ['1 ק"ג בשר שריר', '2 כוסות שעועית', '1 כוס גריסי פנינה', '8 תפוחי אדמה', '2 כפות דבש'], steps: ['משרים את השעועית והגריסים לילה.', 'מסדרים בסיר גדול תפוחי אדמה, בשר, שעועית וגריסים.', 'מכסים במים, מוסיפים דבש ותבלינים ומביאים לרתיחה.', 'מעבירים לפלטה עד למחרת.'], servings: 10, prepMinutes: 20, cookMinutes: 720, guessed: true },
};

const STEP_TITLES: PageCase = {
  name: 'כותרת משנה ותמונה לכל חלק בהכנה, ותשובה לשאלה בסוף',
  html: doc(
    'קרואסון שוקולד מבצק קנוי - קל ומהיר',
    `<header class="site"><a>קל ומהיר</a></header><article><h1>קרואסון שוקולד מבצק קנוי</h1><p>מנות: 12 | זמן הכנה: 15 דקות | זמן אפייה: 20 דקות</p><h2>המצרכים שלנו</h2><ul>${li(['1 חבילה בצק עלים מופשר', '150 גרם שוקולד מריר', '1 ביצה להברשה', 'אבקת סוכר להגשה'])}</ul><h2>אז איך מכינים קרואסון שוקולד?</h2><h3>חותכים את הבצק</h3><p>פותחים את הבצק וחותכים ל-12 משולשים.</p><figure><img src="1.jpg"><figcaption>משולשים לפני גלגול</figcaption></figure><h3>ממלאים ומגלגלים</h3><p>מניחים קוביית שוקולד בבסיס כל משולש ומגלגלים לכיוון הקצה.</p><h3>אופים</h3><p>מברישים בביצה ואופים 20 דקות ב-200 מעלות. מפזרים אבקת סוכר.</p><h2>אפשר להקפיא?</h2><p>כן, עד חודשיים, לפני האפייה.</p></article>${RELATED}`,
  ),
  want: {
    title: 'קרואסון שוקולד מבצק קנוי',
    ingredients: ['1 חבילה בצק עלים מופשר', '150 גרם שוקולד מריר', '1 ביצה להברשה', 'אבקת סוכר להגשה'],
    steps: ['חותכים את הבצק: פותחים את הבצק וחותכים ל-12 משולשים.', 'ממלאים ומגלגלים: מניחים קוביית שוקולד בבסיס כל משולש ומגלגלים לכיוון הקצה.', 'אופים: מברישים בביצה ואופים 20 דקות ב-200 מעלות. מפזרים אבקת סוכר.'],
    servings: 12,
    prepMinutes: 15,
    cookMinutes: 20,
    guessed: true,
  },
};

const PRODUCT: PageCase = {
  name: 'דף של מוצר: רשימת רכיבים של אבקת מרק והוראות שימוש',
  html: doc('אבקת מרק עוף 400 גרם | סופר לדוגמה', `${MENU}<h1>אבקת מרק עוף 400 גרם</h1><span>₪12.90</span><h3>רכיבים</h3><p>מלח, עמילן תירס, שומן צמחי (3%), בצל מיובש, כורכום, חומרי טעם וריח.</p><h3>הוראות הכנה</h3><p>ממיסים כף אבקה בכוס מים רותחים ומערבבים.</p><h3>ערכים תזונתיים</h3><p>אנרגיה: 230 קלוריות ל-100 גרם</p>${FOOTER}`),
  want: null,
};

const LIFE: PageCase = {
  name: 'כתבת טיפים לאירוח שיש בה "מה צריך" ו"איך מכינים"',
  html: doc('איך מארחים 20 איש בלי לחץ | בית לדוגמה', `${MENU}<h1>איך מארחים 20 איש בלי לחץ</h1><h2>מה צריך?</h2><ul>${li(['רשימת אורחים מסודרת', '2 שולחנות מתקפלים', 'סבלנות'])}</ul><h2>איך מכינים את הבית?</h2><p>מתחילים שבוע לפני, ומבקשים עזרה מהמשפחה.</p><p>משאירים מקום למעילים.</p>${COMMENTS}`),
  want: null,
};

const ROUNDUP: PageCase = {
  name: 'כתבת "5 מתכונים": רק קישורים ותקצירים',
  html: doc('5 מתכונים לעוגות בחושות | בית לדוגמה', `${MENU}<h1>5 מתכונים לעוגות בחושות</h1>${['תפוזים', 'שיש', 'גזר', 'קוקוס', 'לימון'].map((t, i) => `<h2>${i + 1}. עוגת ${t}</h2><p>כוס וחצי קמח, 3 ביצים וזה מוכן. עוגת ${t} היא תמיד רעיון טוב.</p><p><a href="/r/${i}">למתכון המלא: עוגת ${t}</a></p>`).join('')}${SHARE}${FOOTER}`),
  want: null,
};

/** בקריאה הראשונה, לפני שום תיקון */
export const FRESH_PAGES: PageCase[] = [
  CARD_NO_LD, HRECIPE, WORD, PRE_LINE, THREE_COLUMNS, ALTERNATING, PARAGRAPHS, DETAILS_TAG, GROUP_STRINGS, FORUM, SHOP, NO_LIST_WORD, NO_STEPS_WORD, RDFA, LETTERS, STEP_TITLES, PRODUCT, LIFE, ROUNDUP,
];

/* ---------- הקבוצה השלישית: שוב דפים שהקוד לא ראה לפני שנמדד ---------- */

const SQUARESPACE: PageCase = {
  name: 'Squarespace: רשימה בפסקה אחת עם br, וכותרות h4',
  html: doc(
    'עוגת פרג ותפוז &mdash; סטודיו לאפייה',
    `<header id="header"><nav><a href="/">בית</a><a href="/blog">בלוג</a></nav></header><main><article class="h-entry entry"><h1 class="entry-title">עוגת פרג ותפוז</h1><div class="sqs-block html-block"><div class="sqs-block-content"><p class="" style="white-space:pre-wrap;">עוגה אחת, קערה אחת.</p><h4 style="white-space:pre-wrap;">מצרכים (לתבנית אינגליש קייק)</h4><p style="white-space:pre-wrap;">3 ביצים<br>כוס סוכר<br>100 גרם פרג טחון<br>מיץ וגרידה מתפוז אחד<br>1 ו-1/2 כוסות קמח תופח</p><h4 style="white-space:pre-wrap;">הכנה</h4><p style="white-space:pre-wrap;">מקציפים ביצים וסוכר עד שהתערובת תפוחה.</p><p style="white-space:pre-wrap;">מקפלים פנימה את שאר המצרכים.</p><p style="white-space:pre-wrap;">אופים 40 דקות ב-170 מעלות. מגישים עם קפה.</p></div></div></article><nav class="item-pagination"><a>הקודם: עוגיות שקדים</a></nav></main>`,
    '<meta property="og:site_name" content="סטודיו לאפייה">',
  ),
  want: { title: 'עוגת פרג ותפוז', ingredients: ['3 ביצים', 'כוס סוכר', '100 גרם פרג טחון', 'מיץ וגרידה מתפוז אחד', '1 ו-1/2 כוסות קמח תופח'], steps: ['מקציפים ביצים וסוכר עד שהתערובת תפוחה.', 'מקפלים פנימה את שאר המצרכים.', 'אופים 40 דקות ב-170 מעלות. מגישים עם קפה.'], notes: 'לתבנית אינגליש קייק', guessed: true },
};

const DIVI: PageCase = {
  name: 'Divi: לשוניות שהקישור שלהן הוא # בלבד',
  html: doc(
    'כרובית שלמה בתנור | ירוק בעיניים',
    around(`<h1>כרובית שלמה בתנור</h1><div class="et_pb_module et_pb_tabs et_pb_tabs_0"><ul class="et_pb_tabs_controls clearfix"><li class="et_pb_tab_0 et_pb_tab_active"><a href="#">מצרכים</a></li><li class="et_pb_tab_1"><a href="#">אופן ההכנה</a></li></ul><div class="et_pb_all_tabs"><div class="et_pb_tab et_pb_tab_0 clearfix et_pb_active_content"><div class="et_pb_tab_content"><ul>${li(['1 כרובית גדולה', '3 כפות שמן זית', '1 כפית מלח גס'])}</ul></div></div><div class="et_pb_tab et_pb_tab_1 clearfix"><div class="et_pb_tab_content"><ol>${li(['מבשלים את הכרובית השלמה 10 דקות במים מומלחים.', 'מסננים, מברישים בשמן ומפזרים מלח.', 'אופים 40 דקות בחום גבוה, עד שהיא שחומה.'])}</ol></div></div></div></div>`),
  ),
  want: { title: 'כרובית שלמה בתנור', ingredients: ['1 כרובית גדולה', '3 כפות שמן זית', '1 כפית מלח גס'], steps: ['מבשלים את הכרובית השלמה 10 דקות במים מומלחים.', 'מסננים, מברישים בשמן ומפזרים מלח.', 'אופים 40 דקות בחום גבוה, עד שהיא שחומה.'], guessed: true },
};

const IN_ASIDE: PageCase = {
  name: 'המצרכים בתוך aside, בעמודה לצד ההכנה',
  html: doc(
    'רביולי בטטה | פסטה ועוד',
    `${MENU}<main><h1>רביולי בטטה</h1><div class="two"><aside class="col-side"><h2>מצרכים</h2><h5>לבצק</h5><ul>${li(['400 גרם קמח', '4 ביצים'])}</ul><h5>למלית</h5><ul>${li(['2 בטטות אפויות', '100 גרם גבינת עיזים'])}</ul></aside><section class="col-main"><h2>הוראות הכנה</h2><ol>${li(['לשים בצק חלק ומניחים לו לנוח חצי שעה.', 'מועכים בטטה וגבינה.', 'מרדדים, ממלאים, סוגרים ומבשלים 4 דקות.'])}</ol></section></div></main>${FOOTER}`,
  ),
  want: { title: 'רביולי בטטה', ingredients: ['לבצק:', '400 גרם קמח', '4 ביצים', 'למלית:', '2 בטטות אפויות', '100 גרם גבינת עיזים'], steps: ['לשים בצק חלק ומניחים לו לנוח חצי שעה.', 'מועכים בטטה וגבינה.', 'מרדדים, ממלאים, סוגרים ומבשלים 4 דקות.'], guessed: true },
};

const STEPS_FIRST: PageCase = {
  name: 'ההכנה כתובה בקוד לפני המצרכים, כי היא בעמודה השמאלית',
  html: doc(
    'טבולה עם רימונים | סלטים',
    `${MENU}<h1>טבולה עם רימונים</h1><div class="row"><div class="col-8"><h2>אופן הכנה</h2><p>משרים את הבורגול רבע שעה במים חמים.</p><p>קוצצים את עשבי התיבול דק מאוד.</p><p>מערבבים הכול ומתבלים בלימון ובשמן.</p></div><div class="col-4"><h2>מצרכים</h2><ul>${li(['חצי כוס בורגול דק', '3 צרורות פטרוזיליה', 'צרור נענע', 'גרגירים מרימון אחד', '3 כפות מיץ לימון'])}</ul></div></div>${RELATED}${FOOTER}`,
  ),
  want: { title: 'טבולה עם רימונים', ingredients: ['חצי כוס בורגול דק', '3 צרורות פטרוזיליה', 'צרור נענע', 'גרגירים מרימון אחד', '3 כפות מיץ לימון'], steps: ['משרים את הבורגול רבע שעה במים חמים.', 'קוצצים את עשבי התיבול דק מאוד.', 'מערבבים הכול ומתבלים בלימון ובשמן.'], guessed: true },
};

const LD_POINTER: PageCase = {
  name: 'JSON-LD שההוראות בו הן רק הפניה לגוף הכתבה',
  html: doc(
    'צלי כתף ברוטב רימונים | אוכל לדוגמה',
    around(`<h1>צלי כתף ברוטב רימונים</h1><h3>מצרכים:</h3><ul>${li(['2 ק"ג כתף בקר', '2 כוסות מיץ רימונים', '4 בצלים'])}</ul><h3>הוראות הכנה:</h3><p>צורבים את הבשר מכל הצדדים בסיר כבד.</p><p>מוסיפים בצל ומיץ רימונים ומכסים.</p><p>מבשלים 4 שעות על להבה נמוכה.</p>`),
    ld({ '@context': 'https://schema.org', '@type': 'Recipe', name: 'צלי כתף ברוטב רימונים', recipeYield: '8', recipeIngredient: ['2 ק"ג כתף בקר', '2 כוסות מיץ רימונים', '4 בצלים'], recipeInstructions: 'הוראות ההכנה המלאות בגוף הכתבה' }),
  ),
  want: { title: 'צלי כתף ברוטב רימונים', ingredients: ['2 ק"ג כתף בקר', '2 כוסות מיץ רימונים', '4 בצלים'], steps: ['צורבים את הבשר מכל הצדדים בסיר כבד.', 'מוסיפים בצל ומיץ רימונים ומכסים.', 'מבשלים 4 שעות על להבה נמוכה.'], servings: 8, guessed: true },
};

const UNCLOSED: PageCase = {
  name: 'HTML ישן בלי תגיות סוגרות',
  html: `<html><head><title>המטבח של זהבה - ממולאים</title></head><body bgcolor=white dir=rtl><center><font size=6 color=maroon><b>עלי גפן ממולאים</b></font></center><hr><font size=4><b>מצרכים</b></font><ul><li>40 עלי גפן<li>2 כוסות אורז עגול<li>1 בצל מגורר<li>חצי כוס שמן זית<li>מיץ מ-2 לימונים</ul><font size=4><b>הכנה</b></font><ol><li>חולטים את עלי הגפן במים רותחים<li>מערבבים אורז, בצל ומחצית השמן<li>מניחים כפית מילוי על כל עלה ומגלגלים<li>מסדרים בסיר, מוסיפים מים, לימון ושמן ומבשלים שעה</ol><p align=center><a href=index.html>חזרה לדף הראשי</a><p align=center>אתם המבקר ה-10452</body></html>`,
  want: { title: 'עלי גפן ממולאים', ingredients: ['40 עלי גפן', '2 כוסות אורז עגול', '1 בצל מגורר', 'חצי כוס שמן זית', 'מיץ מ-2 לימונים'], steps: ['חולטים את עלי הגפן במים רותחים', 'מערבבים אורז, בצל ומחצית השמן', 'מניחים כפית מילוי על כל עלה ומגלגלים', 'מסדרים בסיר, מוסיפים מים, לימון ושמן ומבשלים שעה'], guessed: true },
};

const field = (name: string, label: string, value: string) => `<div class="field field-name-field-${name} field-type-text-long field-label-above"><div class="field-label">${label}:&nbsp;</div><div class="field-items"><div class="field-item even">${value}</div></div></div>`;
const DRUPAL: PageCase = {
  name: 'Drupal: כל שדה בתוך כמה div, והתווית לפניו',
  html: doc(
    'מאפה פילו עם תרד | מרכז הקולינריה',
    `<div id="page"><div id="header">${MENU}</div><h1 class="title" id="page-title">מאפה פילו עם תרד</h1><div class="node node-recipe">${field('prep', 'זמן הכנה', '30 דקות')}${field('bake', 'זמן אפייה', '35 דקות')}${field('yield', 'מספר מנות', '6')}${field('level', 'דרגת קושי', 'קלה')}${field('ingredients', 'מצרכים', '<p>1 חבילת עלי פילו<br />\n500 גרם תרד קפוא<br />\n250 גרם גבינת פטה<br />\n2 ביצים</p>')}${field('directions', 'אופן ההכנה', '<p>מפשירים וסוחטים את התרד.</p>\n<p>מערבבים עם הגבינה והביצים.</p>\n<p>מרפדים תבנית בעלי פילו, ממלאים, מכסים ואופים 35 דקות.</p>')}${field('tags', 'תגיות', '<a>מאפים</a>')}</div></div>`,
  ),
  want: { title: 'מאפה פילו עם תרד', ingredients: ['1 חבילת עלי פילו', '500 גרם תרד קפוא', '250 גרם גבינת פטה', '2 ביצים'], steps: ['מפשירים וסוחטים את התרד.', 'מערבבים עם הגבינה והביצים.', 'מרפדים תבנית בעלי פילו, ממלאים, מכסים ואופים 35 דקות.'], servings: 6, prepMinutes: 30, cookMinutes: 35, guessed: true },
};

const REACT: PageCase = {
  name: 'אפליקציית React: שמות class מקריים, שם ואז כמות, ו"שלב 1 מתוך 3"',
  html: doc(
    'קארי חומוס מהיר | מנות של אמצע השבוע',
    `<div id="root"><div class="css-1ab2c"><div class="css-9f"><span>מתכונים</span><span>/</span><span>טבעוני</span></div><h1 class="css-77">קארי חומוס מהיר</h1><div class="css-r1"><span>4.7</span><span>(31 מדרגים)</span></div><div class="css-m0"><div class="css-m1"><svg></svg><p>זמן כולל</p><p>30 דק׳</p></div><div class="css-m1"><p>מנות</p><p>4</p></div></div><div class="css-l0"><h2>מצרכים</h2><div class="css-stepper"><button>-</button><span>4</span><button>+</button></div><ul class="css-l1">${[['חומוס מבושל', '2 קופסאות'], ['קרם קוקוס', '400 מ״ל'], ['משחת קארי', '2 כפות'], ['תרד טרי', '100 גרם'], ['אורז להגשה', '']].map(([n, q]) => `<li class="css-l2"><span class="css-l3">${n}</span><span class="css-l4">${q}</span></li>`).join('')}</ul></div><div class="css-s0"><h2>הכנה</h2>${['מטגנים את משחת הקארי חצי דקה.', 'מוסיפים קרם קוקוס וחומוס ומבשלים 15 דקות.', 'מערבבים פנימה את התרד ומגישים על אורז.'].map((t, i) => `<div class="css-s1"><h3>שלב ${i + 1} מתוך 3</h3><p>${t}</p></div>`).join('')}</div></div></div>`,
  ),
  want: { title: 'קארי חומוס מהיר', ingredients: ['2 קופסאות חומוס מבושל', '400 מ"ל קרם קוקוס', '2 כפות משחת קארי', '100 גרם תרד טרי', 'אורז להגשה'], steps: ['מטגנים את משחת הקארי חצי דקה.', 'מוסיפים קרם קוקוס וחומוס ומבשלים 15 דקות.', 'מערבבים פנימה את התרד ומגישים על אורז.'], servings: 4, prepMinutes: 30, guessed: true },
};

const SUP_SUB: PageCase = {
  name: 'שברים שנכתבו ב-sup ו-sub, ושורות עם אפשרות נוספת',
  html: doc(
    'מאפינס אוכמניות – אפייה לילדים',
    around(`<h1>מאפינס אוכמניות</h1><h2>המצרכים ל-12 מאפינס:</h2><ul>${li(['<sup>1</sup>/<sub>2</sub> כוס סוכר', '1<sup>1</sup>&frasl;<sub>2</sub> כוסות קמח', '2 ביצים L', '1 גביע (200 מ&quot;ל) יוגורט או שמנת חמוצה', '100-150 גרם אוכמניות, טריות או קפואות'])}</ul><h2>אופן ההכנה:</h2><p><strong>1.</strong> מחממים תנור ל-180 מעלות.</p><p><strong>2.</strong> מערבבים את היבשים, ובקערה אחרת את הרטובים.</p><p><strong>3.</strong> מאחדים, מוסיפים אוכמניות ואופים 22 דקות.</p>`),
  ),
  want: { title: 'מאפינס אוכמניות', ingredients: ['1/2 כוס סוכר', '1 1/2 כוסות קמח', '2 ביצים L', '1 גביע (200 מ"ל) יוגורט או שמנת חמוצה', '100-150 גרם אוכמניות, טריות או קפואות'], steps: ['מחממים תנור ל-180 מעלות.', 'מערבבים את היבשים, ובקערה אחרת את הרטובים.', 'מאחדים, מוסיפים אוכמניות ואופים 22 דקות.'], servings: 12, guessed: true },
};

const NEWSLETTER_POST: PageCase = {
  name: 'ניוזלטר: "מה שצריך" ו"מה עושים", וכפתור הרשמה באמצע',
  html: doc(
    'כדורי שוקולד של ילדות - by ענת - מכתב מהמטבח',
    `<div class="main-menu-content"><a>מכתב מהמטבח</a><button>Subscribe</button></div><article><h1 class="post-title published">כדורי שוקולד של ילדות</h1><div class="available-content"><div class="body markup"><p>השבוע חזרתי הביתה, ומצאתי מחברת ישנה.</p><h3>מה שצריך</h3><ul><li><p>200 גרם ביסקוויטים</p></li><li><p>3 כפות קקאו</p></li><li><p>½ כוס סוכר</p></li><li><p>100 גרם חמאה רכה</p></li><li><p>¼ כוס חלב</p></li></ul><div class="subscription-widget-wrap"><p>מכתב מהמטבח הוא ניוזלטר לקוראים. כדי לקבל פוסטים חדשים, הצטרפו בחינם.</p><input type="email"></div><h3>מה עושים</h3><ol><li><p>מפוררים את הביסקוויטים לפירורים גסים.</p></li><li><p>מערבבים עם כל השאר לעיסה אחידה.</p></li><li><p>מגלגלים כדורים ומצננים שעתיים.</p></li></ol></div></div></article><div class="post-footer"><a>12 Likes</a></div>`,
  ),
  want: { title: 'כדורי שוקולד של ילדות', ingredients: ['200 גרם ביסקוויטים', '3 כפות קקאו', '½ כוס סוכר', '100 גרם חמאה רכה', '¼ כוס חלב'], steps: ['מפוררים את הביסקוויטים לפירורים גסים.', 'מערבבים עם כל השאר לעיסה אחידה.', 'מגלגלים כדורים ומצננים שעתיים.'], guessed: true },
};

const ONE_P: PageCase = {
  name: 'הכול בפסקה אחת עם br, והכותרות לא מודגשות',
  html: doc(
    'מג׳דרה של שכנה | סיפורי מטבח',
    around(`<h1>מג׳דרה של שכנה</h1><div class="text"><p>יש מתכונים שעוברים מדלת לדלת.<br>זה אחד מהם.<br><br>מצרכים:<br>כוס עדשים ירוקות<br>2 כוסות אורז<br>3 בצלים גדולים<br>1 כפית כמון<br>מלח, פלפל שחור<br><br>הכנה:<br>מבשלים את העדשים רבע שעה ומסננים.<br>מטגנים את הבצל עד שהוא חום כהה.<br>מוסיפים אורז, עדשים, תבלינים ו-3.5 כוסות מים רותחים.<br>מבשלים 20 דקות על אש קטנה, מכבים ומשאירים מכוסה.<br><br>מגישים עם יוגורט וסלט קצוץ.<br><br>צילום: יעל דוגמה</p></div>`),
  ),
  want: { title: 'מג׳דרה של שכנה', ingredients: ['כוס עדשים ירוקות', '2 כוסות אורז', '3 בצלים גדולים', '1 כפית כמון', 'מלח, פלפל שחור'], steps: ['מבשלים את העדשים רבע שעה ומסננים.', 'מטגנים את הבצל עד שהוא חום כהה.', 'מוסיפים אורז, עדשים, תבלינים ו-3.5 כוסות מים רותחים.', 'מבשלים 20 דקות על אש קטנה, מכבים ומשאירים מכוסה.', 'מגישים עם יוגורט וסלט קצוץ.'], guessed: true },
};

const ENGLISH_GROUPS: PageCase = {
  name: 'כרטיס באנגלית עם קבוצות, והשלבים ב-JSON-LD בלי קבוצות',
  html: doc(
    'Chicken Noodle Bowls | Weeknight Pan',
    `<h1>Chicken Noodle Bowls</h1><div class="wprm-recipe-container"><h3>Ingredients</h3><div><h4>For the chicken</h4><ul>${wprmItem('1', 'lb', 'chicken thighs')}${wprmItem('2', 'tbsp', 'soy sauce')}</ul></div><div><h4>For the bowls</h4><ul>${wprmItem('8', 'oz', 'rice noodles')}${wprmItem('1', '', 'cucumber', 'sliced')}</ul></div></div>`,
    ld(graph('Chicken Noodle Bowls', { '@type': 'Recipe', name: 'Chicken Noodle Bowls', recipeYield: ['4', '4 servings'], prepTime: 'PT20M', cookTime: 'PT15M', recipeIngredient: ['1 lb chicken thighs', '2 tbsp soy sauce', '8 oz rice noodles', '1 cucumber (sliced)'], recipeInstructions: howTo(['Marinate the chicken in soy sauce.', 'Cook the chicken for 15 minutes.', 'Serve over noodles with cucumber.']) })),
  ),
  want: { title: 'Chicken Noodle Bowls', ingredients: ['For the chicken:', '1 lb chicken thighs', '2 tbsp soy sauce', 'For the bowls:', '8 oz rice noodles', '1 cucumber (sliced)'], steps: ['Marinate the chicken in soy sauce.', 'Cook the chicken for 15 minutes.', 'Serve over noodles with cucumber.'], servings: 4, prepMinutes: 20, cookMinutes: 15 },
};

const METAPHOR: PageCase = {
  name: 'מאמר על "מתכון להצלחה"',
  html: doc('המתכון להצלחה בעבודה | קריירה לדוגמה', `${MENU}<article><h1>המתכון להצלחה בעבודה</h1><h2>המרכיבים</h2><ul>${li(['2 כוסות סבלנות', 'קורט הומור', 'צוות טוב'])}</ul><h2>איך עושים את זה?</h2><p>בונים אמון לאט, ומדברים על הכול.</p><p>לא מוותרים אחרי הכישלון הראשון.</p></article>${COMMENTS}`),
  want: null,
};

const WALL: PageCase = {
  name: 'דף שמבקש להתחבר, ורק תחילת הרשימה גלויה',
  html: doc('פבלובה פירות יער | מועדון הבישול', `${MENU}<h1>פבלובה פירות יער</h1><h2>מצרכים</h2><ul>${li(['6 חלבונים', '300 גרם סוכר'])}</ul><div class="paywall"><h3>להמשך קריאה התחברו</h3><p>המתכון המלא פתוח למנויים בלבד. 2 חודשים ראשונים בחינם!</p><form><input><button>התחברות</button></form></div>${FOOTER}`),
  want: null,
};

const FORUM_ASK: PageCase = {
  name: 'שאלה בפורום: מישהי מחפשת מתכון',
  html: doc('מחפשת מתכון לעוגת יום הולדת ל-20 ילדים - פורום אימהות', `${MENU}<h1>מחפשת מתכון לעוגת יום הולדת ל-20 ילדים</h1><p>היי, מישהי יכולה לעזור? יש לי 2 ילדים אלרגיים ואני צריכה משהו קל.</p><p>מה צריך? ואיך מכינים?</p><h3>תשובות</h3><p>אני שמה 3 כוסות קמח, 4 ביצים וכוס סוכר, מערבבת ואופה 40 דקות.</p><p>תנסי עם אבקת אפייה</p>${FOOTER}`),
  want: null,
};

export const THIRD_PAGES: PageCase[] = [
  SQUARESPACE, DIVI, IN_ASIDE, STEPS_FIRST, LD_POINTER, UNCLOSED, DRUPAL, REACT, SUP_SUB, NEWSLETTER_POST, ONE_P, ENGLISH_GROUPS, METAPHOR, WALL, FORUM_ASK,
];
