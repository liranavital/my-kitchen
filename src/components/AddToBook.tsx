import { useState } from 'react';
import type { RecipeDraft } from '../types';

/** שומר בספר, עובר לדף המתכון ואומר לה שהוא שם. אם לא הצליח, אומר גם את זה */
export type AddToBookFn = (recipe: RecipeDraft) => Promise<void>;

/** מתכון שכבר מוכן: לחיצה אחת והוא בספר. נעול בזמן השמירה, כדי שלחיצה כפולה לא תכניס אותו פעמיים */
export default function AddToBook({ recipe, onAdd }: { recipe: RecipeDraft; onAdd: AddToBookFn }) {
  const [saving, setSaving] = useState(false);
  return (
    <button
      className="btn btn-primary btn-xl"
      disabled={saving}
      onClick={() => {
        setSaving(true);
        void onAdd(recipe).finally(() => setSaving(false));
      }}
    >
      להוסיף לספר
    </button>
  );
}
