import { useEffect, useState } from 'react';
import type { Recipe, RecipeDraft } from '../../types';
import Icon, { type IconName } from '../../components/Icon';
import KitchenHeader from '../../components/KitchenHeader';
import { useToast } from '../../components/Toast';
import { navigate } from '../../hooks/useHashRoute';
import { createDraft, deleteDraft, listDrafts, saveDraft, type StoredDraft } from '../../lib/drafts';
import { draftHasContent } from '../../lib/recipe';
import { scanStatus } from '../../lib/scanClient';
import { takeShared } from '../../lib/shareTarget';
import NotebookScene from './NotebookScene';
import PasteBox from './PasteBox';
import ScanRecipe from './ScanRecipe';
import SearchIdeas from './SearchIdeas';
import './add.css';

type Open = 'paste' | 'search' | 'scan' | null;

/** כל הדרכים להוסיף מתכון. כולן מסתיימות בטופס, לבדיקה לפני השמירה */
export default function AddRecipe({ recipes }: { recipes: Recipe[] }) {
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

  /** false = לא נפתח, ומי שקרא שומר את מה שהיה לו */
  const openForm = async (draft: RecipeDraft): Promise<boolean> => {
    try {
      navigate(`/new/${await storeDraft(draft)}`);
      if (draftHasContent(draft)) toast('מילאתי בשבילך. כדאי לעבור ולבדוק.');
      return true;
    } catch {
      toast('לא הצלחתי לפתוח מתכון חדש. אפשר לנסות שוב.');
      return false;
    }
  };
  const close = () => setOpen(null);

  return (
    <div className="page">
      <KitchenHeader title="מתכון חדש" sub="מאיפה מתחילים?" scene={<NotebookScene />} />

      <Unfinished />

      <div className="choices">
        <Choice icon="link" tone="accent" title="יש לי קישור או הודעה" text="מהוואטסאפ או מאתר" onClick={() => paste()} />
        <Choice icon="edit" tone="gold" title="לכתוב מתכון" text="מהראש או מהמחברת" onClick={() => openForm({})} />
        <Choice icon="search" tone="olive" title="לחפש רעיון" text="למצוא משהו חדש לבשל" onClick={() => setOpen('search')} />
        {scanEnabled && <Choice icon="camera" tone="plain" title="לצלם מתכון" text="דף כתוב הופך למתכון בספר" onClick={() => setOpen('scan')} />}
      </div>

      {open === 'paste' && <PasteBox incoming={incoming} onClose={close} onDraft={openForm} />}
      {open === 'search' && <SearchIdeas recipes={recipes} onClose={close} onDraft={openForm} onLink={paste} />}
      {open === 'scan' && <ScanRecipe onClose={close} onDraft={openForm} />}
    </div>
  );
}

/** אם אין מקום לתמונה, עדיף מתכון בלי תמונה מאשר כלום */
async function storeDraft(draft: RecipeDraft): Promise<string> {
  try {
    return await createDraft(draft);
  } catch (err) {
    if (!draft.image) throw err;
    return createDraft({ ...draft, image: undefined });
  }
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

const nameOf = ({ draft }: StoredDraft) => draft.title?.trim() || draft.ingredients?.[0] || 'מתכון בלי שם';

/** מתכונים שהתחילה ועוד לא שמרה */
function Unfinished() {
  const toast = useToast();
  const [drafts, setDrafts] = useState<StoredDraft[]>([]);
  const load = () => listDrafts().then((all) => setDrafts(all.filter((d) => !d.recipeId && draftHasContent(d.draft))));
  useEffect(() => void load(), []);

  const remove = async (d: StoredDraft) => {
    await deleteDraft(d.id);
    await load();
    toast(`"${nameOf(d)}" הוסר`, { label: 'ביטול', onClick: () => void saveDraft(d.id, d.draft).then(load) });
  };

  if (drafts.length === 0) return null;
  return (
    <section>
      <h2 className="section-title">התחלת ועוד לא סיימת</h2>
      <ul className="unfinished">
        {drafts.map((d) => (
          <li key={d.id}>
            <button className="unfinished-open" onClick={() => navigate(`/new/${d.id}`)}>
              <span className="unfinished-kicker">להמשיך:</span> {nameOf(d)}
            </button>
            <button className="round-btn" aria-label={`להסיר את ${nameOf(d)}`} onClick={() => remove(d)}>
              <Icon name="trash" size={24} />
            </button>
          </li>
        ))}
      </ul>
      <h2 className="section-title">או מתכון חדש</h2>
    </section>
  );
}
