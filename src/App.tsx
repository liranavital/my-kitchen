import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Recipe } from './types';
import { deleteRecipe, loadRecipes, saveRecipe, saveRecipes } from './lib/storage';
import { goBack, navigate, useHashRoute } from './hooks/useHashRoute';
import Splash from './components/Splash';
import Welcome, { hasWelcomed } from './components/Welcome';
import Home from './components/Home';
import RecipeView from './components/RecipeView';
import CookingMode from './components/CookingMode';
import RecipeForm from './components/RecipeForm';
import MyBook from './components/MyBook';
import { ToastProvider } from './components/Toast';
import ShoppingList from './components/ShoppingList';
import TimerDock from './components/TimerDock';
import { TimersProvider } from './hooks/useTimers';
import { useShoppingList } from './hooks/useShoppingList';
import TabBar, { TAB_ROUTES } from './components/TabBar';
import Fridge from './components/Fridge';
import ImportRecipe from './components/ImportRecipe';

export default function App() {
  const route = useHashRoute();
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);
  // פתיחה ראשונה: קבלת פנים מלאה. אחר כך: פתיחה קצרה, פעם אחת בכל הפעלה
  const [showWelcome, setShowWelcome] = useState(() => !hasWelcomed());
  const [showSplash, setShowSplash] = useState(() => hasWelcomed() && !sessionStorage.getItem('mk:splash'));
  /** מספר המנות שנבחר לכל מתכון – נשמר בין תצוגת המתכון למצב בישול */
  const [servingsById, setServingsById] = useState<Record<string, number>>({});
  const shopping = useShoppingList();

  useEffect(() => {
    loadRecipes().then(setRecipes);
    // "לצפות שוב בקבלת הפנים" מהספר שלי
    const replay = () => setShowWelcome(true);
    window.addEventListener('mk:welcome', replay);
    return () => window.removeEventListener('mk:welcome', replay);
  }, []);

  const closeSplash = useCallback(() => {
    sessionStorage.setItem('mk:splash', '1');
    setShowSplash(false);
  }, []);

  const upsert = useCallback(async (recipe: Recipe) => {
    await saveRecipe(recipe);
    setRecipes((prev) => [...(prev ?? []).filter((r) => r.id !== recipe.id), recipe]);
  }, []);

  const remove = useCallback(async (id: string) => {
    await deleteRecipe(id);
    setRecipes((prev) => (prev ?? []).filter((r) => r.id !== id));
  }, []);

  const importMany = useCallback(async (list: Recipe[]) => {
    await saveRecipes(list);
    const ids = new Set(list.map((r) => r.id));
    setRecipes((prev) => [...(prev ?? []).filter((r) => !ids.has(r.id)), ...list]);
  }, []);

  const toggleFavorite = useCallback(
    (recipe: Recipe) => upsert({ ...recipe, favorite: !recipe.favorite }),
    [upsert],
  );

  const current = useMemo(() => {
    if (!recipes || !('id' in route)) return undefined;
    return recipes.find((r) => r.id === route.id);
  }, [recipes, route]);

  const servingsFor = (r: Recipe) => servingsById[r.id] ?? r.servings;
  const setServings = (r: Recipe, n: number) => setServingsById((m) => ({ ...m, [r.id]: n }));

  const withTabs = TAB_ROUTES.has(route.name);
  useEffect(() => {
    document.documentElement.classList.toggle('has-tabbar', withTabs);
  }, [withTabs]);

  let page: React.ReactNode = null;
  if (recipes) {
    if ('id' in route && !current) {
      page = (
        <div className="empty-page">
          <div className="empty-emoji">🥄</div>
          <h2>המתכון לא נמצא</h2>
          <button className="btn btn-primary" onClick={() => navigate('/', true)}>
            חזרה לספר המתכונים
          </button>
        </div>
      );
    } else {
      switch (route.name) {
        case 'home':
          page = <Home recipes={recipes} onToggleFavorite={toggleFavorite} />;
          break;
        case 'recipe':
          page = (
            <RecipeView
              recipe={current!}
              servings={servingsFor(current!)}
              onServingsChange={(n) => setServings(current!, n)}
              onToggleFavorite={() => toggleFavorite(current!)}
              onAddToShopping={(lines) => shopping.addLines(lines, current!.title)}
              onDelete={async () => {
                // קודם עוברים מסך ורק אחר כך מוחקים – כדי שבמעבר לא יהבהב "המתכון לא נמצא"
                const id = current!.id;
                navigate('/', true);
                await remove(id);
              }}
            />
          );
          break;
        case 'cook':
          page = (
            <CookingMode
              recipe={current!}
              servings={servingsFor(current!)}
              onServingsChange={(n) => setServings(current!, n)}
              cookedTotal={recipes.reduce((n, r) => n + (r.cookedCount ?? 0), 0)}
              onCooked={() =>
                upsert({ ...current!, cookedCount: (current!.cookedCount ?? 0) + 1, lastCooked: Date.now(), updatedAt: current!.updatedAt })
              }
            />
          );
          break;
        case 'edit':
          page = (
            <RecipeForm
              initial={current}
              onSave={async (r) => {
                await upsert(r);
                goBack(`/recipe/${r.id}`);
              }}
            />
          );
          break;
        case 'new':
          page = (
            <RecipeForm
              isFirstOwn={!recipes.some((r) => !r.id.startsWith('seed-'))}
              initialOccasion={route.occasion}
              onSave={async (r) => {
                await upsert(r);
                navigate(`/recipe/${encodeURIComponent(r.id)}`, true);
              }}
            />
          );
          break;
        case 'book':
          page = <MyBook recipes={recipes} onImport={importMany} />;
          break;
        case 'shopping':
          page = <ShoppingList list={shopping} />;
          break;
        case 'fridge':
          page = <Fridge recipes={recipes} onAddMissing={(lines, title) => shopping.addLines(lines, title)} />;
          break;
        case 'import':
          page = <ImportRecipe data={route.data} recipes={recipes} onImport={upsert} />;
          break;
      }
    }
  }

  return (
    <ToastProvider>
      <TimersProvider>
        {showWelcome ? (
          <Welcome
            onDone={() => {
              sessionStorage.setItem('mk:splash', '1');
              setShowWelcome(false);
              setShowSplash(false);
            }}
          />
        ) : (
          showSplash && <Splash onDone={closeSplash} ready={recipes !== null} />
        )}
        <main className="app">{page}</main>
        <TimerDock route={route} />
        {withTabs && <TabBar route={route} shoppingCount={shopping.items.filter((i) => !i.checked).length} />}
      </TimersProvider>
    </ToastProvider>
  );
}
