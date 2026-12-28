import { useMemo, useRef, useState } from 'react';
import { CATEGORIES, SUGGESTED_TAGS, type Recipe, type RecipeDraft } from '../../types';
import BackHeader from '../../components/BackHeader';
import GrowingField from '../../components/GrowingField';
import Icon from '../../components/Icon';
import Sheet from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { PROFILE } from '../../data/profile';
import { useBringBack } from '../../hooks/useBringBack';
import { goBack } from '../../hooks/useHashRoute';
import { petalRain } from '../../lib/celebrate';
import { OCCASIONS } from '../../lib/hebcal';
import { changesFrom } from '../../lib/drafts';
import { draftHasContent, draftToRecipe, kindsOf } from '../../lib/recipe';
import ChipPicker from './ChipPicker';
import { fromLines, toLines } from './lines';
import LinesEditor from './LinesEditor';
import PhotoField from './PhotoField';
import { useDraftSaver } from './useDraftSaver';
import './form.css';

interface Props {
  draftId: string;
  draft: RecipeDraft;
  /** קיים כשעורכים מתכון שכבר בספר */
  recipe?: Recipe;
  /** הטופס נפתח על שינויים מפעם קודמת, שלא נשמרו בספר */
  resumed?: boolean;
  onSave: (r: Recipe) => Promise<void>;
  /** מוותרים על התיקון. הוא עובר הלאה, כדי שיהיה אפשר להחזיר אותו */
  onDiscard: (edits: RecipeDraft) => Promise<void>;
  /** המתכון הראשון שהיא מוסיפה בעצמה: חוגגים */
  isFirstOwn?: boolean;
}

const OCCASION_OPTIONS = Object.values(OCCASIONS).map(({ id, label }) => ({ id, label }));

export default function RecipeForm({ draftId, draft: initial, recipe, resumed = false, onSave, onDiscard, isFirstOwn = false }: Props) {
  const toast = useToast();
  const bringBack = useBringBack();
  const [fields, setFields] = useState(() => ({ ...initial, categories: initial.categories ?? [], tags: initial.tags ?? [], occasions: initial.occasions ?? [] }));
  const [ingredients, setIngredients] = useState(() => toLines(initial.ingredients));
  const [steps, setSteps] = useState(() => toLines(initial.steps));
  const [missingName, setMissingName] = useState(false);
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);
  // נקבע פעם אחת, כדי שהחלק הזה לא ייסגר לה באמצע מחיקה של הערה
  const [showMore] = useState(!!(fields.notes || fields.from || fields.story || fields.tags.length || fields.occasions.length));
  const nameRef = useRef<HTMLTextAreaElement>(null);
  const set = (change: Partial<RecipeDraft>) => setFields((f) => ({ ...f, ...change }));

  const draft = useMemo<RecipeDraft>(() => ({ ...fields, ingredients: fromLines(ingredients), steps: fromLines(steps) }), [fields, ingredients, steps]);
  /** המתכון כמו שהיה כשהטופס נפתח */
  const before = useRef(recipe);
  const edits = useMemo(() => (before.current ? changesFrom(before.current, draft) : draft), [draft]);
  const changed = Object.keys(edits).length > 0;
  const saver = useDraftSaver(draftId, edits, recipe?.id);
  /** כבר אמרנו לה פעם אחת שזה לא נשמר. בפעם השנייה נותנים לצאת */
  const warned = useRef(false);

  const save = async () => {
    const ready = draftToRecipe(edits, recipe);
    if (!ready) {
      setAsking(false);
      setMissingName(true);
      nameRef.current?.focus();
      nameRef.current?.scrollIntoView({ block: 'center' });
      return;
    }
    setSaving(true);
    // הספר נכתב בכמה צעדים. אם האפליקציה נסגרת באמצע, מה שכתבה מחכה לה בטופס
    void saver.flush();
    saver.stop();
    try {
      await onSave(ready);
    } catch {
      saver.resume();
      setSaving(false);
      setAsking(false);
      toast('לא הצלחתי לשמור. מה שכתבת עדיין כאן, אפשר לנסות שוב.');
      return;
    }
    if (isFirstOwn) petalRain({ count: 28 });
    if (recipe) toast('השינויים נשמרו', changed ? { label: 'להחזיר כמו שהיה', onClick: () => void bringBack(recipe) } : undefined);
    else toast(isFirstOwn ? `המתכון הראשון שלך בספר, ${PROFILE.name}!` : 'המתכון נשמר בספר');
  };

  const leave = async () => {
    if (recipe && changed) return setAsking(true);
    if (!recipe && draftHasContent(draft)) {
      if (await saver.flush(true)) toast('מה שכתבת מחכה לך ב"הוספה"');
      else if (!warned.current) {
        warned.current = true;
        return toast('לא הצלחתי לשמור את מה שכתבת. כדאי ללחוץ למטה על "לשמור בספר".');
      }
    }
    goBack(recipe ? `/recipe/${encodeURIComponent(recipe.id)}` : '/add');
  };

  return (
    <div className="page form-page">
      <BackHeader title={recipe ? 'עריכת המתכון' : 'מתכון חדש'} onBack={leave} />

      {resumed && recipe && (
        <div className="form-note">
          <p>אלה שינויים שהתחלת ועוד לא נשמרו בספר.</p>
          <button
            className="link-btn"
            onClick={() => {
              saver.stop();
              void onDiscard(edits);
            }}
          >
            לחזור למתכון כמו שהיה
          </button>
        </div>
      )}
      {fields.uncertain && fields.uncertain.length > 0 && (
        <div className="form-note">
          <p>
            לא הייתי בטוחה במילים האלה: <strong>{fields.uncertain.join(', ')}</strong>. כדאי לבדוק אותן.
          </p>
          <button className="link-btn" onClick={() => set({ uncertain: undefined })}>
            בדקתי
          </button>
        </div>
      )}

      <label className="field">
        <span>איך קוראים למתכון?</span>
        <GrowingField
          ref={nameRef}
          value={fields.title ?? ''}
          onText={(title) => {
            set({ title: title.replace(/\s*\n\s*/g, ' ') });
            setMissingName(false);
          }}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
            // "הבא" במקלדת: ישר למצרך הראשון
            e.preventDefault();
            document.querySelector<HTMLElement>('.lines textarea')?.focus();
          }}
          placeholder="למשל: הקציצות של אמא"
          aria-invalid={missingName}
          aria-describedby={missingName ? 'name-missing' : undefined}
        />
        {missingName && (
          <em id="name-missing" className="field-missing" role="alert">
            רק חסר שם למתכון
          </em>
        )}
      </label>

      <PhotoField draft={fields} onChange={(image) => set({ image })} />

      <section>
        <h2 className="section-title">מצרכים</h2>
        <LinesEditor lines={ingredients} onChange={setIngredients} item="מצרך" placeholder="למשל: 2 כוסות קמח" addLabel="עוד מצרך" />
      </section>

      <section>
        <h2 className="section-title">איך מכינים</h2>
        <LinesEditor lines={steps} onChange={setSteps} item="שלב" placeholder="למשל: מערבבים הכול בקערה" addLabel="עוד שלב" numbered />
      </section>

      <section>
        <h2 className="section-title">איזה סוג?</h2>
        <ChipPicker label="סוג המתכון" options={CATEGORIES} value={kindsOf(draft)} onChange={(categories) => set({ categories })} />
      </section>

      <section>
        <h2 className="section-title">כמה מנות, וכמה זמן?</h2>
        <div className="form-numbers">
          <NumberField label="מנות" value={fields.servingsGuessed ? undefined : fields.servings} onChange={(n) => set({ servings: n || undefined, servingsGuessed: n ? undefined : true })} />
          <NumberField label="דקות עבודה" value={fields.prepMinutes} onChange={(prepMinutes) => set({ prepMinutes })} />
          <NumberField label="דקות על האש או בתנור" value={fields.cookMinutes} onChange={(cookMinutes) => set({ cookMinutes })} />
        </div>
      </section>

      <details className="form-more" open={showMore}>
        <summary>
          עוד פרטים <span>לא חובה</span>
          <Icon name="chevron" />
        </summary>
        <label className="field">
          <span>ההערות שלי</span>
          <GrowingField rows={3} enterKeyHint="enter" value={fields.notes ?? ''} onText={(notes) => set({ notes })} placeholder="הטריק הקטן שעושה את ההבדל" />
        </label>
        <label className="field">
          <span>של מי המתכון?</span>
          <input value={fields.from ?? ''} onChange={(e) => set({ from: e.target.value })} placeholder="למשל: סבתא, השכנה" />
        </label>
        <label className="field">
          <span>הסיפור של המתכון</span>
          <GrowingField rows={3} enterKeyHint="enter" value={fields.story ?? ''} onText={(story) => set({ story })} placeholder="מאיפה הוא הגיע? מתי מכינים אותו?" />
        </label>
        <h3>לאיזה חג הוא מתאים?</h3>
        <ChipPicker label="חגים" options={OCCASION_OPTIONS} value={fields.occasions} onChange={(occasions) => set({ occasions })} />
        <h3>מילים שיעזרו למצוא אותו</h3>
        <TagPicker value={fields.tags} onChange={(tags) => set({ tags })} />
      </details>

      <div className="form-save">
        <button className="btn btn-primary btn-xl" onClick={save} disabled={saving}>
          {saving ? 'שומרת…' : 'לשמור בספר'}
        </button>
      </div>

      {asking && (
        <Sheet title="לשמור את השינויים?" onClose={() => setAsking(false)}>
          <button className="btn btn-primary btn-xl" onClick={save} disabled={saving}>
            לשמור
          </button>
          <button
            className="btn btn-ghost btn-block"
            onClick={async () => {
              saver.stop();
              await onDiscard(edits);
              goBack(`/recipe/${encodeURIComponent(recipe!.id)}`);
            }}
          >
            לא לשמור
          </button>
        </Sheet>
      )}
    </div>
  );
}

function NumberField({ label, value, onChange }: { label: string; value?: number; onChange: (n: number) => void }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input inputMode="numeric" value={value || ''} onFocus={(e) => e.target.select()} onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, '').slice(0, 4)))} />
    </label>
  );
}

/** תגיות מוכנות בלחיצה, ומילה משלה */
function TagPicker({ value, onChange }: { value: string[]; onChange: (tags: string[]) => void }) {
  const [own, setOwn] = useState('');
  const options = [...new Set([...SUGGESTED_TAGS, ...value])].map((t) => ({ id: t, label: t }));
  const add = () => {
    const tag = own.trim();
    if (tag && !value.includes(tag)) onChange([...value, tag]);
    setOwn('');
  };
  return (
    <>
      <ChipPicker label="תגיות" options={options} value={value} onChange={onChange} />
      <div className="tag-own">
        <input
          className="input"
          value={own}
          onChange={(e) => setOwn(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            add();
          }}
          // מילה שנכתבה בלי ללחוץ "להוסיף" לא הולכת לאיבוד
          onBlur={add}
          placeholder="מילה משלך"
          aria-label="מילה משלך"
          enterKeyHint="done"
        />
        <button type="button" className="btn btn-ghost btn-sm" onClick={add}>
          להוסיף
        </button>
      </div>
    </>
  );
}
