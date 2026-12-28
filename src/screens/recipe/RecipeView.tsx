import { useEffect, useState } from 'react';
import { categoryOf, type Recipe } from '../../types';
import BackHeader from '../../components/BackHeader';
import Icon from '../../components/Icon';
import IngredientList from '../../components/IngredientList';
import { totalMinutes } from '../../components/RecipeCard';
import NotesCard from '../../components/NotesCard';
import RecipeImage from '../../components/RecipeImage';
import ServingsControl from '../../components/ServingsControl';
import Sheet from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { PROFILE } from '../../data/profile';
import { navigate } from '../../hooks/useHashRoute';
import { petalPopFrom } from '../../lib/celebrate';
import { cookedSummary } from '../../lib/cooked';
import { OCCASIONS } from '../../lib/hebcal';
import { getCookProgress } from '../../lib/cookProgress';
import { amountText, forServings, savedTicks, writtenFor } from '../../lib/portions';
import { isOnlyPhoto } from '../../lib/recipe';
import { scaleIngredients, servingsFactor } from '../../lib/scale';
import { hasAmount } from '../../lib/stepAmounts';
import { cookSteps } from '../../lib/steps';
import { formatMinutes } from '../../lib/timers';
import { timeLabel, timeParts, waitingOf } from '../../lib/waiting';
import AddToShopping from './AddToShopping';
import EditWaiting from './EditWaiting';
import PastVersions from './PastVersions';
import PhotoSheet from './PhotoSheet';
import ShareSheet from './ShareSheet';
import Words from '../../components/Words';
import './recipe.css';

interface Props {
  recipe: Recipe;
  servings: number;
  onServingsChange: (n: number) => void;
  onToggleFavorite: () => void;
  onSaveNotes: (notes: string) => Promise<void>;
  onDelete: () => Promise<void>;
  onAddToShopping: (picked: string[], all: string[]) => void;
  isListed: (line: string) => boolean;
  /** ברשימת הקניות כתובה כמות אחרת. all: כל המצרכים בכמויות שעל המסך */
  isChanged: (line: string, all: string[]) => boolean;
}

export default function RecipeView({ recipe, servings, onServingsChange, onToggleFavorite, onSaveNotes, onDelete, onAddToShopping, isListed, isChanged }: Props) {
  const toast = useToast();
  const [sheet, setSheet] = useState<'shopping' | 'share' | 'delete' | 'photo' | null>(null);
  const close = () => setSheet(null);
  /** קודם הפתק נסגר ושומר את מה שכתוב בו, ורק אז המתכון יורד. כך גם ההערה חוזרת אם מחזירים אותו */
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (leaving) void onDelete().finally(() => setLeaving(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- onDelete נבנה מחדש בכל ציור, והמתכון היה יוצא פעמיים
  }, [leaving]);
  const factor = servingsFactor(recipe.servings, servings);
  const amount = amountText(recipe, servings);
  const toBuy = scaleIngredients(recipe.ingredients, factor);
  const total = totalMinutes(recipe);
  const cooked = cookedSummary(recipe.cookedCount, recipe.lastCooked);
  const steps = cookSteps(recipe.steps);
  const waiting = waitingOf(recipe.steps);
  const parts = timeParts(recipe, waiting);
  const fixedAmounts = factor !== 1 && recipe.steps.some((s) => hasAmount(s, recipe.ingredients));
  const progress = getCookProgress(recipe.id);
  const resumeAt = progress && progress.step < steps.length ? progress.step : 0;
  const path = `/recipe/${encodeURIComponent(recipe.id)}`;
  const onlyPhoto = isOnlyPhoto(recipe);

  return (
    <div className={`page recipe-page${onlyPhoto ? ' only-photo' : ''}`}>
      <BackHeader>
        <button className="back-btn" onClick={() => navigate(`${path}/edit`)}>
          <Icon name="edit" size={20} /> עריכה
        </button>
      </BackHeader>
      <EditWaiting recipe={recipe} />
      {recipe.image ? (
        <button className="recipe-photo" onClick={() => setSheet('photo')}>
          <RecipeImage recipe={recipe} className="recipe-hero" />
          <span className="recipe-photo-label no-print">
            <Icon name="search" size={20} /> לראות את כל התמונה
          </span>
        </button>
      ) : (
        <RecipeImage recipe={recipe} className="recipe-hero" />
      )}

      <div className="recipe-paper">
        <h1>{recipe.title}</h1>
        {recipe.from && <p className="recipe-from">המתכון של {recipe.from}</p>}
        <p className="recipe-meta">
          {total > 0 && (
            <span>
              <Icon name="timer" size={22} /> {waiting.minutes ? timeLabel(recipe) : formatMinutes(total)}
            </span>
          )}
          {recipe.ingredients.length > 0 && amount && (
            <span>
              <Icon name="plate" size={22} /> <Words>{amount}</Words>
            </span>
          )}
        </p>
        {parts && <p className="hint">{parts}</p>}
        {waiting.overnight && <p className="recipe-ahead">מתחילים ערב קודם</p>}

        {steps.length > 0 ? (
          <button className="btn btn-primary btn-xl no-print" onClick={() => navigate(`${path}/cook`)}>
            <Icon name="pot" size={30} /> {resumeAt ? `ממשיכים משלב ${resumeAt + 1}` : 'מתחילים לבשל'}
          </button>
        ) : onlyPhoto ? (
          <button className="btn btn-primary btn-xl no-print" onClick={() => setSheet('photo')}>
            <Icon name="book" size={28} /> לקרוא מהתמונה
          </button>
        ) : (
          <button className="btn btn-primary btn-xl no-print" onClick={() => navigate(`${path}/edit`)}>
            <Icon name="edit" size={26} /> להשלים את המתכון
          </button>
        )}

        <div className="recipe-actions no-print">
          <button
            aria-pressed={recipe.favorite}
            onClick={(e) => {
              if (!recipe.favorite) petalPopFrom(e.currentTarget);
              onToggleFavorite();
            }}
          >
            <Icon name="heart" size={28} filled={recipe.favorite} />
            {recipe.favorite ? 'אהוב' : 'לאהובים'}
          </button>
          {recipe.ingredients.length > 0 && (
            <button onClick={() => setSheet('shopping')}>
              <Icon name="cart" size={28} />
              לקניות
            </button>
          )}
          <button onClick={() => setSheet('share')}>
            <Icon name="share" size={28} />
            לשלוח
          </button>
        </div>
      </div>

      {recipe.ingredients.length > 0 && (
        <section className="recipe-needs">
          <h2 className="section-title">מצרכים</h2>
          <div className="panel">
            <ServingsControl recipe={recipe} value={servings} onChange={onServingsChange} />
            <IngredientList recipeId={recipe.id} ingredients={recipe.ingredients} factor={factor} />
          </div>
        </section>
      )}

      {steps.length > 0 && (
        <section className="recipe-steps">
          <h2 className="section-title">איך מכינים</h2>
          {fixedAmounts && <p className="recipe-ahead">כמויות שכתובות כאן, בתוך ההכנה, הן {writtenFor(recipe)}.</p>}
          <ol className="steps panel">
            {steps.map((step, i) => (
              <li key={i}>
                <span className="step-num" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  {step.section && step.section !== steps[i - 1]?.section && <h3>{step.section}</h3>}
                  <p>
                    <Words>{step.text}</Words>
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {!leaving && <NotesCard notes={recipe.notes} onSave={onSaveNotes} />}

      {recipe.story?.trim() && (
        <section>
          <h2 className="section-title">הסיפור של המתכון</h2>
          <p className="recipe-story">{recipe.story}</p>
        </section>
      )}

      <footer className="recipe-foot">
        {cooked && <p className="no-print">{cooked}</p>}
        <p className="recipe-tags no-print">
          {[...recipe.categories.map((c) => categoryOf(c).label), ...(recipe.occasions ?? []).map((o) => OCCASIONS[o].label), ...recipe.tags]
            .filter((label, i, all) => all.indexOf(label) === i)
            .map((label) => (
              <span key={label}>{label}</span>
            ))}
        </p>
        <p className="print-only">מהמטבח של {PROFILE.name}</p>
        {recipe.source && (
          <p>
            המתכון המקורי:{' '}
            <a href={recipe.source.url} target="_blank" rel="noopener noreferrer">
              {recipe.source.site}
            </a>
          </p>
        )}
        <PastVersions recipe={recipe} />
        <button className="link-btn danger no-print" onClick={() => setSheet('delete')}>
          להוציא מהספר
        </button>
      </footer>

      {sheet === 'photo' && recipe.image && <PhotoSheet image={recipe.image} title={recipe.title} onClose={close} />}
      {sheet === 'share' && <ShareSheet recipe={recipe} servings={servings} onClose={close} />}
      {sheet === 'shopping' && (
        <AddToShopping
          amount={recipe.servingsGuessed ? amount : `הכמויות ${forServings(servings)}`}
          lines={toBuy}
          ready={savedTicks(recipe.id, recipe.ingredients)}
          isListed={isListed}
          isChanged={(line) => isChanged(line, toBuy)}
          onClose={close}
          onAdd={(lines) => {
            const updated = lines.some((line) => isChanged(line, toBuy));
            onAddToShopping(lines, toBuy);
            close();
            toast(updated ? 'רשימת הקניות עודכנה' : lines.length === 1 ? 'נוסף לרשימת הקניות' : `${lines.length} דברים נוספו לקניות`, { label: 'לרשימה', passing: true, onClick: () => navigate('/shopping') });
          }}
        />
      )}
      {sheet === 'delete' && (
        <Sheet title="להוציא מהספר?" onClose={close}>
          <p>
            "{recipe.title}" ייצא מהספר. אפשר להחזיר אותו במשך חודשיים, דרך "הגדרות".
          </p>
          <button className="btn btn-danger btn-block" onClick={() => setLeaving(true)}>
            כן, להוציא
          </button>
          <button className="btn btn-ghost btn-block" onClick={close}>
            להשאיר בספר
          </button>
        </Sheet>
      )}
    </div>
  );
}
