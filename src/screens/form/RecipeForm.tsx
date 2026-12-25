import { useEffect, useRef, useState } from 'react';
import { CATEGORIES, type CategoryId, type Recipe, type RecipeDraft } from '../../types';
import { saveDraft } from '../../lib/drafts';
import { compressImage } from '../../lib/image';
import { draftToRecipe } from '../../lib/recipe';
import './form.css';
import BackHeader from '../../components/BackHeader';
import { petalRain } from '../../lib/celebrate';
import { PROFILE } from '../../data/profile';
import { OCCASIONS, type OccasionId } from '../../lib/hebcal';
import RecipeImage from '../../components/RecipeImage';
import { useToast } from '../../components/Toast';

interface Props {
  draftId: string;
  draft: RecipeDraft;
  /** קיים כשעורכים מתכון שכבר בספר */
  recipe?: Recipe;
  onSave: (r: Recipe) => Promise<void>;
  /** זה המתכון הראשון שהיא מוסיפה בעצמה – חוגגים */
  isFirstOwn?: boolean;
}

const toLines = (text: string) =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

export default function RecipeForm({ draftId, draft: initial, recipe, onSave, isFirstOwn = false }: Props) {
  const toast = useToast();
  const [title, setTitle] = useState(initial.title ?? '');
  const [category, setCategory] = useState<CategoryId>(initial.categories?.[0] ?? 'mains');
  const [prep, setPrep] = useState(initial.prepMinutes ? String(initial.prepMinutes) : '');
  const [cook, setCook] = useState(initial.cookMinutes ? String(initial.cookMinutes) : '');
  const [servings, setServings] = useState(String(initial.servings ?? 4));
  const [ingredients, setIngredients] = useState(initial.ingredients?.join('\n') ?? '');
  const [steps, setSteps] = useState(initial.steps?.join('\n') ?? '');
  const [secret, setSecret] = useState(initial.notes ?? '');
  const [from, setFrom] = useState(initial.from ?? '');
  const [occasions, setOccasions] = useState<OccasionId[]>(initial.occasions ?? []);
  const [story, setStory] = useState(initial.story ?? '');
  const [image, setImage] = useState<string | undefined>(initial.image);
  const [uncertain, setUncertain] = useState<string[]>(initial.uncertain ?? []);
  const [error, setError] = useState('');
  const [dirty, setDirty] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const mark =
    <T,>(setter: (v: T) => void) =>
    (v: T) => {
      setter(v);
      setDirty(true);
    };

  const pickImage = async (file?: File) => {
    if (!file) return;
    try {
      setImage(await compressImage(file));
      setDirty(true);
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const current: RecipeDraft = {
    ...initial,
    title,
    categories: [category],
    prepMinutes: Number(prep) || 0,
    cookMinutes: Number(cook) || 0,
    servings: Number(servings) || 4,
    ingredients: toLines(ingredients),
    steps: toLines(steps),
    notes: secret,
    from,
    story,
    occasions,
    image,
    uncertain,
  };
  useEffect(() => {
    if (dirty) saveDraft(draftId, current, recipe?.id);
  });

  const save = async () => {
    const ready = draftToRecipe(current, recipe);
    if (!ready) {
      setError('איך קוראים למתכון? 🙂');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    try {
      await onSave(ready);
    } catch {
      toast('לא הצלחתי לשמור. מה שכתבת עדיין כאן, אפשר לנסות שוב.');
      return;
    }
    if (isFirstOwn) petalRain({ count: 28 });
    toast(isFirstOwn ? `המתכון הראשון שלך בספר, ${PROFILE.name}!` : 'המתכון נשמר בספר');
  };

  return (
    <div className="form-page page">
      <BackHeader title={recipe ? 'עריכת מתכון' : 'מתכון חדש'} />

      <div className="form">
        <div className="image-picker" onClick={() => fileRef.current?.click()} role="button" tabIndex={0}>
          <RecipeImage recipe={{ title, categories: [category], occasions, image }} />
          <span className="image-picker-label">📷 {image ? 'החלפת תמונה' : 'הוספת תמונה'}</span>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pickImage(e.target.files?.[0])} />
        </div>
        {image && (
          <button className="link-btn" onClick={() => mark(setImage)(undefined)}>
            הסרת התמונה
          </button>
        )}

        <label className="field">
          <span>שם המתכון *</span>
          <input
            value={title}
            onChange={(e) => {
              mark(setTitle)(e.target.value);
              setError('');
            }}
            placeholder="למשל: הקציצות של אמא"
            aria-invalid={!!error}
          />
          {error && <em className="field-error">{error}</em>}
        </label>

        <div className="field">
          <span>קטגוריה</span>
          <div className="cat-picker">
            {CATEGORIES.map((c) => (
              <button key={c.id} type="button" className={`filter-chip ${category === c.id ? 'active' : ''}`} onClick={() => mark(setCategory)(c.id)}>
                {c.emoji} {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span>חגים ומועדים</span>
          <small className="field-hint">המתכון יופיע במסך הבית כשהחג מתקרב</small>
          <div className="cat-picker">
            {Object.values(OCCASIONS).map((o) => {
              const on = occasions.includes(o.id);
              return (
                <button
                  key={o.id}
                  type="button"
                  className={`filter-chip ${on ? 'active' : ''}`}
                  aria-pressed={on}
                  onClick={() => mark(setOccasions)(on ? occasions.filter((x) => x !== o.id) : [...occasions, o.id])}
                >
                  {o.emoji} {o.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="field-row">
          <label className="field">
            <span>הכנה (דק')</span>
            <input type="number" inputMode="numeric" min="0" value={prep} onChange={(e) => mark(setPrep)(e.target.value)} placeholder="15" />
          </label>
          <label className="field">
            <span>בישול (דק')</span>
            <input type="number" inputMode="numeric" min="0" value={cook} onChange={(e) => mark(setCook)(e.target.value)} placeholder="30" />
          </label>
          <label className="field">
            <span>מנות</span>
            <input type="number" inputMode="numeric" min="1" value={servings} onChange={(e) => mark(setServings)(e.target.value)} />
          </label>
        </div>

        {uncertain.length > 0 && (
          <div className="uncertain-banner" role="note">
            <span>
              ⚠️ היה קשה לקרוא את המילים: <strong>{uncertain.join(' · ')}</strong> – כדאי לבדוק אותן למטה.
            </span>
            <button className="mini-btn dark" onClick={() => setUncertain([])} aria-label="הבנתי">
              ✓
            </button>
          </div>
        )}

        <label className="field">
          <span>🧺 מצרכים</span>
          <small className="field-hint">מצרך בכל שורה. שורה שמסתיימת בנקודתיים היא כותרת (למשל "לבצק:")</small>
          <textarea rows={8} value={ingredients} onChange={(e) => mark(setIngredients)(e.target.value)} placeholder={'2 כוסות קמח\nחצי כוס סוכר\n3 ביצים'} />
        </label>

        <label className="field">
          <span>👣 שלבי הכנה</span>
          <small className="field-hint">שלב בכל שורה. זמנים כמו "20 דקות" יהפכו לטיימר במצב בישול</small>
          <textarea rows={8} value={steps} onChange={(e) => mark(setSteps)(e.target.value)} placeholder={'מחממים תנור ל-180 מעלות\nמערבבים הכל בקערה\nאופים 30 דקות'} />
        </label>

        <div className="field-row two">
          <label className="field">
            <span>📜 של מי המתכון?</span>
            <input value={from} onChange={(e) => mark(setFrom)(e.target.value)} placeholder="למשל: מהשכנה, מחברת ישנה…" list="from-suggestions" />
            <datalist id="from-suggestions">
              <option value="אמא" />
              <option value="סבתא" />
              <option value="סבא" />
              <option value="דודה" />
              <option value="שכנה" />
            </datalist>
          </label>
        </div>

        <label className="field story-field">
          <span>📖 הסיפור של המתכון</span>
          <small className="field-hint">מאיפה הוא הגיע? מתי מכינים אותו?</small>
          <textarea rows={3} value={story} onChange={(e) => mark(setStory)(e.target.value)} placeholder="את המתכון הזה קיבלתי מ…" />
        </label>

        <label className="field secret-field">
          <span>💛 הסודות של אמא</span>
          <textarea rows={3} value={secret} onChange={(e) => mark(setSecret)(e.target.value)} placeholder="הטריק הקטן שעושה את כל ההבדל…" />
        </label>
      </div>

      <div className="save-bar">
        <button className="btn btn-primary btn-xl" onClick={save}>
          שמירה בספר
        </button>
      </div>
    </div>
  );
}
