import { useRef, useState } from 'react';
import type { CategoryId, RecipeDraft } from '../../types';
import Icon from '../../components/Icon';
import RecipeImage from '../../components/RecipeImage';
import { useToast } from '../../components/Toast';
import { compressImage } from '../../lib/image';

/** תמונה אמיתית, או האיור שמתאים לשם. הטלפון שואל לבד: לצלם או לבחור מהתמונות */
export default function PhotoField({ draft, onChange }: { draft: RecipeDraft; onChange: (image: string | undefined) => void }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await compressImage(file));
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <div className="photo-field">
      <RecipeImage recipe={{ title: draft.title ?? '', categories: draft.categories as CategoryId[], occasions: draft.occasions, image: draft.image }} />
      <div>
        <button type="button" className="btn btn-sm" disabled={busy} onClick={() => input.current?.click()}>
          <Icon name="camera" /> {busy ? 'רגע…' : draft.image ? 'להחליף תמונה' : 'להוסיף תמונה'}
        </button>
        {draft.image && (
          <button type="button" className="link-btn" onClick={() => onChange(undefined)}>
            להסיר את התמונה
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}
