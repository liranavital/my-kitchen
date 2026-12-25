import { useCallback, useEffect, useState } from 'react';
import type { Recipe } from './types';
import { navigate, useHashRoute, type Route } from './hooks/useHashRoute';
import { useRecipes } from './hooks/useRecipes';
import { useShoppingList } from './hooks/useShoppingList';
import { TimersProvider } from './hooks/useTimers';
import TabBar, { TAB_ROUTES } from './components/TabBar';
import TimerDock from './components/TimerDock';
import { ToastProvider, useToast } from './components/Toast';
import AddRecipe from './screens/add/AddRecipe';
import CookingMode from './screens/cook/CookingMode';
import CookWhat from './screens/cook-what/CookWhat';
import EditRecipe from './screens/form/EditRecipe';
import CategoryPage from './screens/home/CategoryPage';
import Home from './screens/home/Home';
import ImportRecipe from './screens/import/ImportRecipe';
import RecipeView from './screens/recipe/RecipeView';
import Settings from './screens/settings/Settings';
import ShoppingList from './screens/shopping/ShoppingList';
import Welcome, { hasWelcomed } from './screens/welcome/Welcome';

export default function App() {
  return (
    <ToastProvider>
      <TimersProvider>
        <Kitchen />
      </TimersProvider>
    </ToastProvider>
  );
}

function Kitchen() {
  const route = useHashRoute();
  const book = useRecipes();
  const shopping = useShoppingList();
  const [showWelcome, setShowWelcome] = useState(() => !hasWelcomed());

  const withTabs = TAB_ROUTES.has(route.name);
  useEffect(() => {
    document.documentElement.classList.toggle('has-tabbar', withTabs);
  }, [withTabs]);

  if (showWelcome) return <Welcome onDone={() => setShowWelcome(false)} />;
  return (
    <>
      <main className="app">
        {book.recipes ? (
          <Screen route={route} book={book} recipes={book.recipes} shopping={shopping} onReplayWelcome={() => setShowWelcome(true)} />
        ) : (
          book.failed && <CannotOpen onRetry={book.retry} />
        )}
      </main>
      <TimerDock route={route} />
      {withTabs && <TabBar route={route} shoppingCount={shopping.items.filter((i) => !i.checked).length} />}
    </>
  );
}

interface ScreenProps {
  route: Route;
  recipes: Recipe[];
  book: ReturnType<typeof useRecipes>;
  shopping: ReturnType<typeof useShoppingList>;
  onReplayWelcome: () => void;
}

function Screen({ route, recipes, book, shopping, onReplayWelcome }: ScreenProps) {
  const toast = useToast();
  /** מספר המנות שנבחר לכל מתכון: משותף לדף המתכון ולמצב הבישול */
  const [servingsById, setServingsById] = useState<Record<string, number>>({});

  const { upsert } = book;
  const toggleFavorite = useCallback(
    (r: Recipe) => {
      upsert({ ...r, favorite: !r.favorite }).catch(() => toast('לא הצלחתי לשמור. אפשר לנסות שוב.'));
    },
    [upsert, toast],
  );

  switch (route.name) {
    case 'home':
      return <Home recipes={recipes} onToggleFavorite={toggleFavorite} />;
    case 'category':
      return <CategoryPage category={route.category} recipes={recipes} onToggleFavorite={toggleFavorite} />;
    case 'what':
      return <CookWhat recipes={recipes} onAddMissing={shopping.addLines} />;
    case 'add':
      return <AddRecipe />;
    case 'shopping':
      return <ShoppingList list={shopping} />;
    case 'settings':
      return <Settings recipes={recipes} onImport={book.importMany} onReplayWelcome={onReplayWelcome} />;
    case 'import':
      return <ImportRecipe data={route.data} recipes={recipes} onImport={upsert} />;
    case 'new':
      return <EditRecipe key={route.draftId} draftId={route.draftId} recipes={recipes} onSave={upsert} />;
  }

  const recipe = recipes.find((r) => r.id === route.id);
  if (!recipe) return <NotFound />;
  const servings = servingsById[recipe.id] ?? recipe.servings;
  const saveNotes = (notes: string) => upsert({ ...recipe, notes, updatedAt: Date.now() });
  const setServings = (n: number) => setServingsById((m) => ({ ...m, [recipe.id]: n }));

  switch (route.name) {
    case 'recipe':
      return (
        <RecipeView
          recipe={recipe}
          servings={servings}
          onServingsChange={setServings}
          onToggleFavorite={() => toggleFavorite(recipe)}
          onSaveNotes={saveNotes}
          onAddToShopping={(lines) => shopping.addLines(lines, recipe.title)}
          onDelete={async () => {
            await book.remove(recipe.id);
            navigate('/', true);
          }}
        />
      );
    case 'edit':
      return <EditRecipe key={recipe.id} recipe={recipe} recipes={recipes} onSave={upsert} />;
    case 'cook':
      return (
        <CookingMode
          recipe={recipe}
          servings={servings}
          cookedTotal={recipes.reduce((n, r) => n + (r.cookedCount ?? 0), 0)}
          onSaveNotes={saveNotes}
          onCooked={() => upsert({ ...recipe, cookedCount: (recipe.cookedCount ?? 0) + 1, lastCooked: Date.now() })}
        />
      );
  }
}

function NotFound() {
  return (
    <div className="empty-page">
      <h1>המתכון הזה לא בספר</h1>
      <p>אולי הוא נמחק. שאר המתכונים מחכים במקום שלהם.</p>
      <button className="btn btn-primary" onClick={() => navigate('/', true)}>
        לספר המתכונים
      </button>
    </div>
  );
}

/** הטלפון לא נתן לקרוא את הספר. לא מציגים ספר ריק: זה היה נראה כאילו הכול נמחק */
function CannotOpen({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="empty-page" role="alert">
      <h1>הספר לא נפתח</h1>
      <p>המתכונים שמורים בטלפון, רק לא הצלחתי לפתוח אותם עכשיו.</p>
      <button className="btn btn-primary" onClick={onRetry}>
        לנסות שוב
      </button>
      <p className="hint">אם זה חוזר, לסגור את האפליקציה ולפתוח אותה מחדש.</p>
    </div>
  );
}
