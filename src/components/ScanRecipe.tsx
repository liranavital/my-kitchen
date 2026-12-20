import { useRef, useState } from 'react';
import { CATEGORIES } from '../types';
import { getFamilyCode, prepareImage, scanImages, ScanError, setFamilyCode, type ScannedRecipe } from '../lib/scanClient';

interface Photo {
  dataUrl: string;
  media_type: string;
  data: string;
}

const MAX_PHOTOS = 4;

/** סריקת מתכון בכתב יד מתמונה (גם כמה עמודים) */
export default function ScanRecipe({ onApply, onClose }: { onApply: (r: ScannedRecipe, photo?: string) => void; onClose: () => void }) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [keepPhoto, setKeepPhoto] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [needCode, setNeedCode] = useState(false);
  const [code, setCode] = useState(getFamilyCode());
  const [result, setResult] = useState<ScannedRecipe | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const addFiles = async (files: FileList | null) => {
    if (!files) return;
    setError('');
    try {
      const room = MAX_PHOTOS - photos.length;
      const next = await Promise.all([...files].slice(0, room).map((f) => prepareImage(f)));
      setPhotos((p) => [...p, ...next].slice(0, MAX_PHOTOS));
      setResult(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const scan = async () => {
    if (needCode) setFamilyCode(code);
    setBusy(true);
    setError('');
    try {
      setResult(await scanImages(photos.map(({ media_type, data }) => ({ media_type, data }))));
      setNeedCode(false);
    } catch (e) {
      const err = e instanceof ScanError ? e : new ScanError('failed');
      if (err.code === 'bad_code') setNeedCode(true);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const category = result && CATEGORIES.find((c) => c.id === result.category);

  return (
    <div className="sheet-backdrop" onClick={() => !busy && onClose()}>
      <div className="bottom-sheet tall" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="סריקת מתכון בכתב יד">
        <h2>📷 סריקת מתכון בכתב יד</h2>
        <p className="hint">מצלמים את כרטיס המתכון (אפשר כמה עמודים), ו-Claude קורא את כתב היד וממלא את הטופס. כדאי לצלם ישר מלמעלה, באור טוב.</p>

        {photos.length < MAX_PHOTOS && !busy && (
          <div className="scan-pick">
            <button className="btn btn-primary" onClick={() => cameraRef.current?.click()}>
              📸 צילום
            </button>
            <button className="btn btn-ghost" onClick={() => galleryRef.current?.click()}>
              🖼️ מהגלריה
            </button>
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => (addFiles(e.target.files), (e.target.value = ''))} />
            <input ref={galleryRef} type="file" accept="image/*" multiple hidden onChange={(e) => (addFiles(e.target.files), (e.target.value = ''))} />
          </div>
        )}

        {photos.length > 0 && (
          <div className="scan-thumbs">
            {photos.map((p, i) => (
              <div key={i} className="scan-thumb">
                <img src={p.dataUrl} alt={`עמוד ${i + 1}`} />
                <span className="scan-page">{i + 1}</span>
                {!busy && (
                  <button
                    className="scan-remove"
                    aria-label={`הסרת עמוד ${i + 1}`}
                    onClick={() => {
                      setPhotos((ps) => ps.filter((_, j) => j !== i));
                      setResult(null);
                    }}
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {needCode && (
          <label className="field">
            <span>🔑 הקוד המשפחתי</span>
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="הקוד שקבעתם להגדרת הסריקה" autoComplete="off" />
          </label>
        )}

        {busy && (
          <div className="scan-busy" role="status">
            <span className="spinner" aria-hidden="true" />
            קוראת את כתב היד… זה לוקח כחצי דקה ✍️
          </div>
        )}
        {error && !busy && <p className="scan-error" role="alert">{error}</p>}

        {result && !busy && (
          <div className="paste-preview scan-result">
            <div>
              📝 <strong>{result.title || 'מתכון בלי שם'}</strong>
            </div>
            {category && <div>{category.emoji} {category.label}</div>}
            {result.from && <div>📜 של {result.from}</div>}
            <div>🧺 {result.ingredients.filter((l) => !l.trim().endsWith(':')).length} מצרכים</div>
            <div>👣 {result.steps.length} שלבים</div>
            {result.servings && <div>🍽️ {result.servings} מנות</div>}
            {result.uncertain.length > 0 && (
              <div className="uncertain">
                ⚠️ כדאי לבדוק: <strong>{result.uncertain.join(' · ')}</strong>
              </div>
            )}
          </div>
        )}

        {photos.length > 0 && (
          <label className="keep-photo">
            <input type="checkbox" checked={keepPhoto} onChange={(e) => setKeepPhoto(e.target.checked)} />
            לשמור את צילום כתב היד כתמונת המתכון 💛
          </label>
        )}

        <div className="sheet-actions">
          {result ? (
            <button className="btn btn-primary" onClick={() => onApply(result, keepPhoto ? photos[0]?.dataUrl : undefined)}>
              מילוי הטופס
            </button>
          ) : (
            <button className="btn btn-primary" disabled={photos.length === 0 || busy || (needCode && !code.trim())} onClick={scan}>
              {busy ? 'סורקת…' : '✨ סריקה'}
            </button>
          )}
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>
            ביטול
          </button>
        </div>
        <p className="hint small">התמונה נשלחת לקריאה ב-Claude, הבינה המלאכותית של חברת Anthropic, דרך השרת של האתר. צריך חיבור לאינטרנט.</p>
      </div>
    </div>
  );
}
