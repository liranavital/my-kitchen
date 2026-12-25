import { useEffect, useState } from 'react';
import type { Recipe } from '../../types';
import { categoryOf, mainCategory } from '../../types';
import { formatMinutes } from '../../lib/timers';
import { recipeToShareText, whatsappUrl } from '../../lib/share';
import { navigate } from '../../hooks/useHashRoute';

import ServingsControl from '../../components/ServingsControl';
import IngredientList from '../../components/IngredientList';
import { useToast } from '../../components/Toast';
import AddToShopping from './AddToShopping';
import { scaleIngredients } from '../../lib/scale';
import { cookedSummary } from '../../lib/cooked';
import { canShareLink, shareLink } from '../../lib/shareLink';
import { OCCASIONS } from '../../lib/hebcal';
import FavButton from '../../components/FavButton';
import RecipeImage from '../../components/RecipeImage';
import BackHeader from '../../components/BackHeader';
import './recipe.css';
import WhatsAppIcon from '../../components/WhatsAppIcon';
import Icon from '../../components/Icon';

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
  const cat = categoryOf(mainCategory(recipe));
  const id = encodeURIComponent(recipe.id);

  // קישור הייבוא מוכן מראש: בספארי, פתיחת WhatsApp/שיתוף חייבת לקרות מיד בלחיצה
  const [importLink, setImportLink] = useState('');
  useEffect(() => {
    let alive = true;
    if (canShareLink() && location.protocol.startsWith('http')) shareLink(recipe).then((l) => alive && setImportLink(l), () => undefined);
    return () => {
      alive = false;
    };
  }, [recipe]);
  const fullShareText = () => {
    const text = recipeToShareText(recipe, servings);
    return importLink ? `${text}\n\n📲 להוספת המתכון לספר המתכונים שלך בלחיצה:\n${importLink}` : text;
  };

  const shareWhatsApp = () => {
    window.open(whatsappUrl(fullShareText()), '_blank', 'noopener');
  };
  const shareOther = async () => {
    const text = fullShareText();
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
      <BackHeader title={recipe.title}>
        <FavButton on={recipe.favorite} title={recipe.title} onToggle={onToggleFavorite} />
      </BackHeader>
      <div className="hero">
        <RecipeImage recipe={recipe} />
      </div>
      <button className="btn btn-block no-print" onClick={() => navigate(`/recipe/${id}/edit`)}>
        <Icon name="edit" /> עריכה
      </button>

      <div className="sheet">
        <span className="chip-sm">
          {cat.emoji} {cat.label}
        </span>
        <h1 className="recipe-title">{recipe.title}</h1>
        {(recipe.from || cooked || (recipe.occasions?.length ?? 0) > 0) && (
          <div className="recipe-sub">
            {recipe.from && <span className="from">📜 המתכון של {recipe.from}</span>}
            {recipe.occasions?.map((o) => (
              <span key={o} className="occasion-tag">
                {OCCASIONS[o]?.emoji} {OCCASIONS[o]?.label}
              </span>
            ))}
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

        {recipe.notes.trim() && (
          <section className="secret">
            <h2>💛 הסודות של אמא</h2>
            <p>{recipe.notes}</p>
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
              <p>למחוק את "{recipe.title}"? </p>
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
