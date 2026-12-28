import { useCallback, useLayoutEffect, useState } from 'react';
import type { Recipe, RecipeDraft } from './types';
import { goBack, navigate, useHashRoute, type Route } from './hooks/useHashRoute';
import { BookContext, useRecipes } from './hooks/useRecipes';
import { useShoppingList } from './hooks/useShoppingList';
import { TimersProvider } from './hooks/useTimers';
import { cookingNow, getCookProgress, setCookProgress } from './lib/cookProgress';
import { saveServings, savedServings } from './lib/portions';
import { draftToRecipe } from './lib/recipe';
import { sceneUrl } from './lib/art';
import { isAmountChanged, isListed } from './lib/shopping';
import Rescue from './components/Rescue';
import TabBar, { TAB_ROUTES } from './components/TabBar';
import TimerDock from './components/TimerDock';
import { ToastProvider, useToast } from './components/Toast';
import AddRecipe from './screens/add/AddRecipe';
import CookingMode from './screens/cook/CookingMode';
import CookWhat from './screens/cook-what/CookWhat';
import EditRecipe from './screens/form/EditRecipe';
import CategoryPage from './screens/home/CategoryPage';
import Home, { forgetSearch } from './screens/home/Home';
import ImportRecipe from './screens/import/ImportRecipe';
import RecipeView from './screens/recipe/RecipeView';
import Settings from './screens/settings/Settings';
import ShoppingList from './screens/shopping/ShoppingList';
import Welcome, { hasWelcomed } from './screens/welcome/Welcome';

export default function App() {
  return (
    <Rescue>
      <ToastProvider>
        <TimersProvider>
          <Kitchen />
        </TimersProvider>
      </ToastProvider>
    </Rescue>
  );
}

function Kitchen() {
  const route = useHashRoute();
  const book = useRecipes();
  const shopping = useShoppingList();
  const [showWelcome, setShowWelcome] = useState(() => !hasWelcomed());

  // חיפוש ישן שנשאר פתוח נראה כאילו כל המתכונים נעלמו
  const [visit, setVisit] = useState(0);
  const closeSearch = () => {
    forgetSearch();
    setVisit((n) => n + 1);
  };

  const withTabs = TAB_ROUTES.has(route.name);
  // לפני הציור: אחרת לרגע הלשוניות מכסות את הטיימרים, והם קופצים
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('has-tabbar', withTabs);
  }, [withTabs]);

  // רק בדף הבית: קבלת הפנים לא עומדת בין אמא לבין מתכון ששלחו לה בקישור
  if (showWelcome && route.name === 'home')
    return (
      <BookContext.Provider value={book}>
        <Welcome book={book} onDone={() => setShowWelcome(false)} />
      </BookContext.Provider>
    );
  return (
    <BookContext.Provider value={book}>
      <main className="app">
        {book.recipes ? (
          <Screen route={route} visit={visit} book={book} recipes={book.recipes} shopping={shopping} />
        ) : (
          book.failed && <CannotOpen onRetry={book.retry} />
        )}
      </main>
      <TimerDock route={route} />
      {withTabs && <TabBar route={route} shoppingCount={shopping.items.filter((i) => !i.checked).length} onHome={closeSearch} />}
    </BookContext.Provider>
  );
}

interface ScreenProps {
  route: Route;
  /** מתחלף כשלוחצים על "מתכונים" */
  visit: number;
  recipes: Recipe[];
  book: ReturnType<typeof useRecipes>;
  shopping: ReturnType<typeof useShoppingList>;
}

function Screen({ route, visit, recipes, book, shopping }: ScreenProps) {
  const toast = useToast();
  /** מספר המנות שנבחר לכל מתכון: משותף לדף המתכון ולמצב הבישול */
  const [servingsById, setServingsById] = useState<Record<string, number>>(() => ({
    ...savedServings(),
    ...Object.fromEntries(cookingNow().flatMap((p) => (p.servings ? [[p.recipeId, p.servings]] : []))),
  }));

  const { save, update } = book;
  const quickSave = useCallback(
    (id: string, edit: (r: Recipe) => Recipe) => update(id, edit).catch(() => toast('לא הצלחתי לשמור. אפשר לנסות שוב.')),
    [update, toast],
  );
  const toggleFavorite = useCallback((r: Recipe) => void quickSave(r.id, (now) => ({ ...now, favorite: !now.favorite })), [quickSave]);

  const leftTheBook = (id: string) =>
    toast('המתכון יצא מהספר', {
      label: 'להחזיר',
      onClick: () =>
        book.restore(id).then(
          () => toast('המתכון חזר לספר'),
          () => toast('לא הצלחתי להחזיר אותו. הוא מחכה לך בהגדרות.'),
        ),
    });
  const remove = async ({ id }: Recipe) => {
    try {
      await book.remove(id);
    } catch {
      return toast('לא הצלחתי להוציא את המתכון. אפשר לנסות שוב.');
    }
    navigate('/', true);
    leftTheBook(id);
  };

  /**
   * מתכון שלם, של האפליקציה או של המשפחה, נכנס ישר לספר בלי לעבור בטופס.
   * replace: כשהמסך שממנו באים (קישור שנפתח) כבר לא נחוץ, וחזרה לא צריכה לעבור בו.
   */
  const addToBook = async (draft: RecipeDraft, replace = false) => {
    const recipe = draftToRecipe(draft);
    if (!recipe) return;
    try {
      await save(recipe);
    } catch {
      return toast('לא הצלחתי להוסיף את המתכון. אפשר לנסות שוב.');
    }
    const path = `/recipe/${encodeURIComponent(recipe.id)}`;
    navigate(path, replace);
    toast('המתכון בספר שלך', {
      label: 'להוציא',
      onClick: () => {
        // עדיין בדף שלו: חוזרים למקום שממנו באה. אם כבר עברה הלאה, לא מזיזים אותה
        if (location.hash === `#${path}`) goBack();
        else if (location.hash.startsWith(`#${path}/`)) navigate('/', true);
        book.remove(recipe.id).then(
          () => leftTheBook(recipe.id),
          () => toast('לא הצלחתי להוציא את המתכון. אפשר לנסות שוב.'),
        );
      },
    });
  };

  switch (route.name) {
    case 'home':
      return <Home key={visit} recipes={recipes} onToggleFavorite={toggleFavorite} onRestore={book.restore} onAdd={addToBook} />;
    case 'category':
      return <CategoryPage category={route.category} recipes={recipes} onToggleFavorite={toggleFavorite} onAdd={addToBook} />;
    case 'what':
      return <CookWhat recipes={recipes} shopping={shopping} onAdd={addToBook} />;
    case 'add':
      return <AddRecipe recipes={recipes} onAdd={addToBook} />;
    case 'shopping':
      return <ShoppingList list={shopping} />;
    case 'settings':
      return <Settings recipes={recipes} damaged={book.damaged} onMerge={book.merge} onRestore={book.restore} />;
    case 'import':
      return <ImportRecipe data={route.data} recipes={recipes} onAdd={(r) => addToBook(r, true)} />;
    case 'new':
      return <EditRecipe key={route.draftId} draftId={route.draftId} recipes={recipes} onSave={save} />;
  }

  const recipe = recipes.find((r) => r.id === route.id);
  if (!recipe) return <NotFound />;
  const servings = servingsById[recipe.id] ?? recipe.servings;
  const saveNotes = (notes: string) => update(recipe.id, (now) => ({ ...now, notes, updatedAt: Date.now() }));
  const setServings = (n: number) => {
    const chosen = n === recipe.servings ? undefined : n;
    setServingsById(({ [recipe.id]: _, ...others }) => (chosen ? { ...others, [recipe.id]: chosen } : others));
    saveServings(recipe.id, chosen);
    // גם הבישול שבאמצע זוכר כמה מנות. בלי זה הבחירה הישנה הייתה חוזרת אחרי סגירה
    const cooking = getCookProgress(recipe.id);
    if (cooking) setCookProgress({ ...cooking, servings: chosen });
  };

  // key: מעבר ממתכון למתכון (דרך טיימר) הוא מסך חדש. אחרת השלב וההערה של האחד היו עוברים לשני
  switch (route.name) {
    case 'recipe':
      return (
        <RecipeView
          key={recipe.id}
          recipe={recipe}
          servings={servings}
          onServingsChange={setServings}
          onToggleFavorite={() => toggleFavorite(recipe)}
          onSaveNotes={saveNotes}
          onAddToShopping={(picked, all) => shopping.addLines(picked, recipe.title, all)}
          isListed={(line) => isListed(shopping.items, line, recipe.title)}
          isChanged={(line, all) => isAmountChanged(shopping.items, line, all, recipe.title)}
          onDelete={() => remove(recipe)}
        />
      );
    case 'edit':
      return (
        <EditRecipe
          key={recipe.id}
          recipe={recipe}
          recipes={recipes}
          onSave={async (edited) => {
            await save(edited);
            // "כפול" של מתכון בלי מספר מנות לא אומר כלום אחרי שנכתב מספר
            if (edited.servingsGuessed !== recipe.servingsGuessed) setServings(recipe.servings);
          }}
        />
      );
    case 'cook':
      return (
        <CookingMode
          key={recipe.id}
          recipe={recipe}
          servings={servings}
          onDone={() => setServings(recipe.servings)}
          cookedTotal={recipes.reduce((n, r) => n + (r.cookedCount ?? 0), 0)}
          onSaveNotes={saveNotes}
          onSavePhoto={(image) =>
            update(recipe.id, (now) => ({ ...now, image, updatedAt: Date.now() })).catch(() => {
              throw new Error('לא הצלחתי לשמור את התמונה. אפשר לנסות שוב.');
            })
          }
          onCooked={() => update(recipe.id, (now) => ({ ...now, cookedCount: (now.cookedCount ?? 0) + 1, lastCooked: Date.now() }))}
        />
      );
  }
}

function NotFound() {
  return (
    <div className="empty-page">
      <img src={sceneUrl('notebook')} alt="" />
      <h1>המתכון הזה לא בספר</h1>
      <p>אולי הוצאת אותו. שאר המתכונים מחכים במקום שלהם.</p>
      <button className="btn btn-primary btn-xl" onClick={() => navigate('/', true)}>
        לספר המתכונים
      </button>
    </div>
  );
}

/** הטלפון לא נתן לקרוא את הספר. לא מציגים ספר ריק: זה היה נראה כאילו הכול נמחק */
function CannotOpen({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="empty-page" role="alert">
      <img src={sceneUrl('notebook')} alt="" />
      <h1>הספר לא נפתח</h1>
      <p>המתכונים שמורים בטלפון, רק לא הצלחתי לפתוח אותם עכשיו.</p>
      <button className="btn btn-primary btn-xl" onClick={onRetry}>
        לנסות שוב
      </button>
      <p className="hint">אם זה חוזר, לסגור את האפליקציה ולפתוח אותה מחדש.</p>
    </div>
  );
}
