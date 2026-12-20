import { useState } from 'react';
import type { Recipe } from '../types';
import { categoryOf } from '../types';
import { formatMinutes } from '../lib/timers';
import { recipeToShareText, whatsappUrl } from '../lib/share';
import { goBack, navigate } from '../hooks/useHashRoute';
import { RecipeImage } from './RecipeCard';
import ServingsControl from './ServingsControl';
import IngredientList from './IngredientList';
import { useToast } from './Toast';
import AddToShopping from './AddToShopping';
import { scaleIngredients } from '../lib/scale';
import { cookedSummary } from '../lib/cooked';

interface Props {
  recipe: Recipe;
  servings: number;
  onServingsChange: (n: number) => void;
  onToggleFavorite: () => void;
  onDelete: () => void;
  onAddToShopping: (lines: string[]) => void;
}

export default function RecipeView({ recipe, servings, onServingsChange, onToggleFavorite, onDelete, onAddToShopping }: Props) {
  const toast = useToast();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showShopping, setShowShopping] = useState(false);
  const cooked = cookedSummary(recipe.cookedCount, recipe.lastCooked);
  const factor = recipe.servings > 0 ? servings / recipe.servings : 1;
  const cat = categoryOf(recipe.category);
  const id = encodeURIComponent(recipe.id);

  const shareWhatsApp = () => {
    window.open(whatsappUrl(recipeToShareText(recipe, servings)), '_blank', 'noopener');
  };
  const shareOther = async () => {
    const text = recipeToShareText(recipe, servings);
    try {
      if (navigator.share) await navigator.share({ title: recipe.title, text });
      else {
        await navigator.clipboard.writeText(text);
        toast('המתכון הועתק – אפשר להדביק בכל מקום 📋');
      }
    } catch {
      /* המשתמשת ביטלה */
    }
  };

  return (
    <div className="recipe-page">
      <div className="hero">
        <RecipeImage recipe={recipe} className="hero-img" />
        <div className="hero-bar no-print">
          <button className="icon-btn glass" onClick={() => goBack('/')} aria-label="חזרה">
            →
          </button>
          <div className="hero-actions">
            <button className={`icon-btn glass`} onClick={onToggleFavorite} aria-label="מועדף" aria-pressed={recipe.favorite}>
              {recipe.favorite ? '❤️' : '🤍'}
            </button>
            <button className="icon-btn glass" onClick={() => navigate(`/recipe/${id}/edit`)} aria-label="עריכה">
              ✏️
            </button>
          </div>
        </div>
      </div>

      <div className="sheet">
        <span className="chip-sm">
          {cat.emoji} {cat.label}
        </span>
        <h1 className="recipe-title">{recipe.title}</h1>
        {(recipe.from || cooked) && (
          <div className="recipe-sub">
            {recipe.from && <span className="from">📜 המתכון של {recipe.from}</span>}
            {cooked && <span className="cooked">👩‍🍳 {cooked}</span>}
          </div>
        )}

        <div className="meta-row">
          {recipe.prepMinutes > 0 && (
            <div className="meta">
              <span className="meta-icon">🔪</span>
              <span className="meta-label">הכנה</span>
              <strong>{formatMinutes(recipe.prepMinutes)}</strong>
            </div>
          )}
          {recipe.cookMinutes > 0 && (
            <div className="meta">
              <span className="meta-icon">🔥</span>
              <span className="meta-label">בישול / אפייה</span>
              <strong>{formatMinutes(recipe.cookMinutes)}</strong>
            </div>
          )}
          <div className="meta">
            <span className="meta-icon">🍽️</span>
            <span className="meta-label">מנות</span>
            <strong>{recipe.servings}</strong>
          </div>
        </div>

        <button className="btn btn-primary btn-xl cook-cta no-print" onClick={() => navigate(`/recipe/${id}/cook`)}>
          👩‍🍳 מתחילים לבשל!
        </button>

        {recipe.story?.trim() && (
          <section className="story">
            <h2>📖 הסיפור של המתכון</h2>
            <p>{recipe.story}</p>
          </section>
        )}

        <section className="section">
          <div className="section-head">
            <h2>מצרכים</h2>
            <button className="btn btn-ghost btn-sm no-print" onClick={() => setShowShopping(true)}>
              🛒 לרשימת הקניות
            </button>
          </div>
          <ServingsControl base={recipe.servings} value={servings} onChange={onServingsChange} />
          <p className="print-only">כמויות ל-{servings} מנות</p>
          {factor !== 1 && <p className="scaled-note">הכמויות חושבו מחדש עבור {servings} מנות ✨</p>}
          <IngredientList ingredients={recipe.ingredients} factor={factor} />
        </section>

        <section className="section">
          <h2>אופן ההכנה</h2>
          <ol className="steps">
            {recipe.steps.map((s, i) => (
              <li key={i}>
                <span className="step-num">{i + 1}</span>
                <p>{s}</p>
              </li>
            ))}
          </ol>
        </section>

        {recipe.secretNotes.trim() && (
          <section className="secret">
            <h2>💛 הסודות של אמא</h2>
            <p>{recipe.secretNotes}</p>
          </section>
        )}

        <div className="share-row no-print">
          <button className="btn btn-whatsapp" onClick={shareWhatsApp}>
            <WhatsAppIcon /> שיתוף ב-WhatsApp
          </button>
          <button className="btn btn-ghost" onClick={shareOther}>
            📤 שיתוף אחר
          </button>
          <button className="btn btn-ghost" onClick={() => window.print()}>
            🖨️ הדפסה
          </button>
        </div>

        {showShopping && (
          <AddToShopping
            lines={scaleIngredients(recipe.ingredients, factor)}
            servings={servings}
            onClose={() => setShowShopping(false)}
            onAdd={(lines) => {
              onAddToShopping(lines);
              setShowShopping(false);
              toast(`נוספו ${lines.length} מצרכים לרשימת הקניות 🛒`);
            }}
          />
        )}

        <div className="danger-zone no-print">
          {confirmDelete ? (
            <div className="confirm">
              <p>למחוק את "{recipe.title}"? אי אפשר לבטל.</p>
              <div className="confirm-actions">
                <button className="btn btn-danger" onClick={onDelete}>
                  כן, למחוק
                </button>
                <button className="btn btn-ghost" onClick={() => setConfirmDelete(false)}>
                  ביטול
                </button>
              </div>
            </div>
          ) : (
            <button className="link-btn" onClick={() => setConfirmDelete(true)}>
              🗑️ מחיקת המתכון
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function WhatsAppIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.5-.3Z" />
    </svg>
  );
}
