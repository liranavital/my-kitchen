import { useEffect, useState } from 'react';
import type { RecipeDraft } from '../../types';
import Icon from '../../components/Icon';
import KitchenHeader from '../../components/KitchenHeader';
import { navigate } from '../../hooks/useHashRoute';
import { categoryArt } from '../../lib/art';
import { createDraft, listDrafts, type StoredDraft } from '../../lib/drafts';
import { scanStatus, type ScannedRecipe } from '../../lib/scanClient';
import ScanRecipe from './ScanRecipe';
import SmartPaste from './SmartPaste';
import './add.css';

const open = async (draft: RecipeDraft) => navigate(`/new/${await createDraft(draft)}`);

const fromScan = (r: ScannedRecipe, image?: string): RecipeDraft => ({
  title: r.title,
  categories: [r.category],
  ingredients: r.ingredients,
  steps: r.steps,
  notes: r.notes,
  uncertain: r.uncertain,
  image,
  from: r.from ?? undefined,
  servings: r.servings ?? undefined,
  prepMinutes: r.prepMinutes ?? undefined,
  cookMinutes: r.cookMinutes ?? undefined,
});

/** כל הדרכים להוסיף מתכון. כולן מסתיימות בטופס, לבדיקה לפני השמירה */
export default function AddRecipe() {
  const [paste, setPaste] = useState(false);
  const [scan, setScan] = useState(false);
  const [scanEnabled, setScanEnabled] = useState(false);
  const [drafts, setDrafts] = useState<StoredDraft[]>([]);
  useEffect(() => {
    scanStatus().then((s) => setScanEnabled(s.enabled));
    listDrafts().then((all) => setDrafts(all.filter((d) => !d.recipeId)));
  }, []);
  return (
    <div className="page">
      <KitchenHeader title="מתכון חדש" sub="איך נוח לך להוסיף?" scene={<img src={categoryArt('baking')} alt="" />} />
      <button className="btn btn-primary btn-xl" onClick={() => open({})}>
        <Icon name="edit" /> לכתוב מתכון
      </button>
      <button className="btn btn-ghost btn-xl btn-block" onClick={() => setPaste(true)}>
        להדביק מתכון
      </button>
      {scanEnabled && (
        <button className="btn btn-ghost btn-xl btn-block" onClick={() => setScan(true)}>
          <Icon name="camera" /> לצלם מתכון
        </button>
      )}
      {drafts.map((d) => (
        <button key={d.id} className="btn btn-block" onClick={() => navigate(`/new/${d.id}`)}>
          להמשיך: {d.draft.title || 'מתכון בלי שם'}
        </button>
      ))}
      {paste && (
        <SmartPaste
          onClose={() => setPaste(false)}
          onApply={({ minutes, ...p }) => open({ ...p, prepMinutes: minutes })}
        />
      )}
      {scan && <ScanRecipe onClose={() => setScan(false)} onApply={(r, photo) => open(fromScan(r, photo))} />}
    </div>
  );
}
