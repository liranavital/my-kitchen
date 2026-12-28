import { useEffect, useRef, useState } from 'react';
import type { Recipe } from '../../types';
import Bloom from '../../components/Bloom';
import NotesCard from '../../components/NotesCard';
import PhotoButton from '../../components/PhotoButton';
import RecipeImage from '../../components/RecipeImage';
import { PROFILE } from '../../data/profile';
import { backTo, navigate } from '../../hooks/useHashRoute';
import { petalRain } from '../../lib/celebrate';
import { cookedMilestone } from '../../lib/milestones';

interface Props {
  recipe: Recipe;
  cookedTotal: number;
  onCooked: () => Promise<void>;
  onSaveNotes: (notes: string) => Promise<void>;
  onSavePhoto: (image: string) => Promise<void>;
  onBack: () => void;
}

const isToday = (ts?: number) => !!ts && new Date(ts).toDateString() === new Date().toDateString();

/** סוף הבישול: המנה על צלחת, ומקום לרשום משהו לפעם הבאה. הבישול נרשם לבד, פעם אחת ביום */
export default function CookFinish({ recipe, cookedTotal, onCooked, onSaveNotes, onSavePhoto, onBack }: Props) {
  const [milestone, setMilestone] = useState<string | null>(null);
  const counted = useRef(false);
  useEffect(() => {
    if (counted.current || isToday(recipe.lastCooked)) return;
    counted.current = true;
    onCooked().then(
      () => {
        const message = cookedMilestone(cookedTotal + 1);
        setMilestone(message);
        if (message) petalRain({ count: 30 });
      },
      () => undefined,
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps -- הבישול נרשם פעם אחת, כשמגיעים לסוף
  }, []);

  return (
    <div className="cook-finish page">
      <div className="plate finish-plate" aria-hidden="true">
        <RecipeImage recipe={recipe} />
        <Bloom size={66} className="finish-bloom" />
      </div>
      <h1>{milestone ? 'בתיאבון!' : `בתיאבון, ${PROFILE.name}!`}</h1>
      <p>{milestone ?? recipe.title}</p>
      {/* הצילום שלה מחליף את הציור בכל הספר. למתכון שכבר יש תמונה מחליפים אותה בעריכה */}
      {!recipe.image && (
        <PhotoButton className="note-add" onPick={onSavePhoto}>
          לצלם את מה שיצא
        </PhotoButton>
      )}
      <NotesCard notes={recipe.notes} onSave={onSaveNotes} />
      <button className="btn btn-primary btn-xl" onClick={() => backTo(`/recipe/${encodeURIComponent(recipe.id)}`)}>
        חזרה למתכון
      </button>
      <button className="btn btn-block" onClick={() => navigate('/', true)}>
        לכל המתכונים
      </button>
      <button className="link-btn" onClick={onBack}>
        חזרה לשלב האחרון
      </button>
    </div>
  );
}
