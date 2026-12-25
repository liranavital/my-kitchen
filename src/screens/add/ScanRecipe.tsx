import { useRef, useState } from 'react';
import type { RecipeDraft } from '../../types';
import Icon from '../../components/Icon';
import Sheet from '../../components/Sheet';
import { getFamilyCode, prepareImage, scanImages, ScanError, scanToDraft, setFamilyCode } from '../../lib/scanClient';
import Waiting from './Waiting';

type Photo = Awaited<ReturnType<typeof prepareImage>>;
const MAX_PHOTOS = 4;

/** מתכון כתוב על דף: מצלמים (עד 4 דפים), והטקסט נפתח בטופס לבדיקה */
export default function ScanRecipe({ onDraft, onClose }: { onDraft: (d: RecipeDraft) => Promise<boolean>; onClose: () => void }) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [keepPhoto, setKeepPhoto] = useState(true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [needCode, setNeedCode] = useState(false);
  const [code, setCode] = useState(getFamilyCode);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);

  const add = async (input: HTMLInputElement) => {
    const files = [...(input.files ?? [])].slice(0, MAX_PHOTOS - photos.length);
    input.value = ''; // כדי שאפשר יהיה לבחור שוב את אותה תמונה
    setProblem('');
    try {
      const ready = await Promise.all(files.map((f) => prepareImage(f)));
      setPhotos((p) => [...p, ...ready].slice(0, MAX_PHOTOS));
    } catch (e) {
      setProblem((e as Error).message);
    }
  };

  const read = async () => {
    if (needCode) setFamilyCode(code);
    setBusy(true);
    setProblem('');
    try {
      const recipe = await scanImages(photos.map(({ media_type, data }) => ({ media_type, data })));
      if (!(await onDraft(scanToDraft(recipe, keepPhoto ? photos[0].dataUrl : undefined)))) setBusy(false);
    } catch (e) {
      const err = e instanceof ScanError ? e : new ScanError('failed');
      if (err.code === 'bad_code') setNeedCode(true);
      setProblem(err.message);
      setBusy(false);
    }
  };

  const started = photos.length > 0;
  return (
    <Sheet
      title="לצלם מתכון"
      onClose={onClose}
      canClose={!busy}
      tall
      foot={
        started &&
        !busy && (
          <button className="btn btn-primary btn-xl" disabled={needCode && !code.trim()} onClick={read}>
            לקרוא את המתכון
          </button>
        )
      }
    >
      {busy ? (
        <Waiting title="רגע, קוראים את המתכון" slow="כתב יד לוקח בערך חצי דקה." />
      ) : (
        <>
          <p className="paste-intro">מצלמים את הדף ישר מלמעלה, באור טוב. אפשר עד {MAX_PHOTOS} דפים של אותו מתכון.</p>
          {photos.length < MAX_PHOTOS && (
            <div className="scan-pick">
              <button className={`btn ${started ? 'btn-ghost' : 'btn-primary'}`} onClick={() => camera.current?.click()}>
                <Icon name="camera" /> {started ? 'עוד דף' : 'לצלם'}
              </button>
              <button className="btn btn-ghost" onClick={() => gallery.current?.click()}>
                מהתמונות שלי
              </button>
              <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => add(e.target)} />
              <input ref={gallery} type="file" accept="image/*" multiple hidden onChange={(e) => add(e.target)} />
            </div>
          )}

          {problem && (
            <p className="paste-tip" role="alert">
              {problem}
            </p>
          )}
          {needCode && (
            <label className="field scan-code">
              <span>מילת הקוד של המשפחה</span>
              <input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
            </label>
          )}

          {started && (
            <>
              <ul className="scan-pages">
                {photos.map((p, i) => (
                  <li key={i}>
                    <img src={p.dataUrl} alt={`דף ${i + 1}`} />
                    <button className="btn btn-ghost btn-sm" aria-label={`להסיר את דף ${i + 1}`} onClick={() => setPhotos((ps) => ps.filter((_, j) => j !== i))}>
                      להסיר
                    </button>
                  </li>
                ))}
              </ul>
              <label className="scan-keep">
                <input type="checkbox" checked={keepPhoto} onChange={(e) => setKeepPhoto(e.target.checked)} />
                לשמור את הצילום כתמונה של המתכון
              </label>
            </>
          )}
          <p className="hint">כדי לקרוא את הכתב, התמונה נשלחת דרך האינטרנט לשירות קריאה חיצוני.</p>
        </>
      )}
    </Sheet>
  );
}
