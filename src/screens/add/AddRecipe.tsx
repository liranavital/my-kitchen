import { useEffect, useState } from 'react';
import type { Recipe } from '../../types';
import type { AddToBookFn } from '../../components/AddToBook';
import Icon, { type IconName } from '../../components/Icon';
import KitchenHeader from '../../components/KitchenHeader';
import { useToast } from '../../components/Toast';
import { navigate } from '../../hooks/useHashRoute';
import { sceneUrl } from '../../lib/art';
import { createDraft, deleteDraft, draftName, restoreDraft, unfinishedRecipes, type StoredDraft } from '../../lib/drafts';
import { whatToCheck } from '../../lib/pasted';
import { draftHasContent } from '../../lib/recipe';
import { scanStatus } from '../../lib/scanClient';
import { takeShared } from '../../lib/shareTarget';
import PasteBox, { type OpenForm } from './PasteBox';
import ScanRecipe from './ScanRecipe';
import SearchIdeas from './SearchIdeas';
import './add.css';

type Open = 'paste' | 'search' | 'scan' | null;

/**
 * כל הדרכים להוסיף מתכון. מה שהיא כותבת, מדביקה או מצלמת נפתח בטופס, לבדיקה לפני השמירה.
 * מתכון של האפליקציה כבר מוכן, ונכנס ישר לספר (onAdd).
 */
export default function AddRecipe({ recipes, onAdd }: { recipes: Recipe[]; onAdd: AddToBookFn }) {
  const toast = useToast();
  const [open, setOpen] = useState<Open>(null);
  /** מה שהתיבה תתחיל לעבוד עליו מיד: שיתוף מאפליקציה אחרת, או תוצאה מהחיפוש */
  const [incoming, setIncoming] = useState('');
  const [scanEnabled, setScanEnabled] = useState(false);

  const paste = (text = '') => {
    setIncoming(text);
    setOpen('paste');
  };
  useEffect(() => {
    scanStatus().then((s) => setScanEnabled(s.enabled));
    const shared = takeShared();
    if (shared) paste(shared);
  }, []);

  const openForm: OpenForm = async (draft, { unsure, more = [] } = {}) => {
    // היו שני מתכונים בהודעה: השני מחכה ב"התחלת ועוד לא סיימת", ולא מתערבב עם הראשון
    for (const other of more) await createDraft(other);
    navigate(`/new/${await createDraft(draft)}`);
    if (draftHasContent(draft)) toast(whatToCheck(draft, { unsure, more: more.length }));
  };
  const close = () => setOpen(null);

  return (
    <div className="page">
      <KitchenHeader title="מתכון חדש" sub="מאיפה מתחילים?" scene={<img src={sceneUrl('notebook')} alt="" />} />

      <Unfinished />

      <div className="choices">
        <Choice icon="link" tone="accent" title="שלחו לי מתכון" text="מהוואטסאפ או מאתר" onClick={() => paste()} />
        <Choice icon="edit" tone="gold" title="לכתוב מתכון" text="מהראש או מהמחברת" onClick={() => openForm({})} />
        <Choice icon="search" tone="olive" title="לחפש רעיון" text="למצוא משהו חדש לבשל" onClick={() => setOpen('search')} />
        {scanEnabled && <Choice icon="camera" tone="plain" title="לצלם מתכון" text="דף כתוב הופך למתכון בספר" onClick={() => setOpen('scan')} />}
      </div>

      {open === 'paste' && <PasteBox incoming={incoming} onClose={close} onDraft={openForm} />}
      {open === 'search' && <SearchIdeas recipes={recipes} onClose={close} onAdd={onAdd} onLink={paste} />}
      {open === 'scan' && <ScanRecipe onClose={close} onDraft={openForm} />}
    </div>
  );
}

function Choice({ icon, tone, title, text, onClick }: { icon: IconName; tone: string; title: string; text: string; onClick: () => void }) {
  return (
    <button className="choice" onClick={onClick}>
      <span className={`choice-icon ${tone}`}>
        <Icon name={icon} size={30} />
      </span>
      <span className="choice-text">
        <span className="choice-title">{title}</span>
        <span className="choice-sub">{text}</span>
      </span>
      <Icon name="chevron" size={22} className="choice-arrow" />
    </button>
  );
}

/** מתכונים שהתחילה ועוד לא שמרה */
function Unfinished() {
  const toast = useToast();
  const [drafts, setDrafts] = useState<StoredDraft[]>([]);
  const load = () => unfinishedRecipes().then(setDrafts);
  useEffect(() => void load(), []);

  const remove = async (d: StoredDraft) => {
    await deleteDraft(d.id);
    await load();
    toast(`"${draftName(d)}" יצא מהרשימה`, {
      label: 'להחזיר',
      onClick: () =>
        restoreDraft(d).then(load, () => toast('לא הצלחתי להחזיר אותו. אפשר לנסות שוב.')),
    });
  };

  if (drafts.length === 0) return null;
  return (
    <section>
      <h2 className="section-title">התחלת ועוד לא סיימת</h2>
      <ul className="unfinished">
        {drafts.map((d) => (
          <li key={d.id}>
            <button className="resume resume-writing" onClick={() => navigate(`/new/${d.id}`)}>
              <Icon name="edit" size={28} />
              <span>
                להמשיך לכתוב
                <strong>{draftName(d)}</strong>
              </span>
              <Icon name="chevron" />
            </button>
            <button className="link-btn" aria-label={`להסיר את ${draftName(d)}`} onClick={() => remove(d)}>
              להסיר
            </button>
          </li>
        ))}
      </ul>
      <h2 className="section-title">או מתכון חדש</h2>
    </section>
  );
}
