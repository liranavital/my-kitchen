import { useEffect, useRef, useState } from 'react';
import type { Recipe } from '../../types';
import HowTo from '../../components/HowTo';
import Icon from '../../components/Icon';
import Sheet from '../../components/Sheet';
import { PROFILE } from '../../data/profile';
import { useBringBack } from '../../hooks/useBringBack';
import { bringsMarks, CopyError, isHers, isNewBook, olderVersions, previewMerge, readCopy, recipesCount, type CopyContent } from '../../lib/backup';
import { timeAgo } from '../../lib/cooked';
import { draftName, listDrafts, missingDrafts } from '../../lib/drafts';
import { isIOS } from '../../lib/install';
import { listSnapshots, readSnapshot, type SnapshotInfo } from '../../lib/snapshots';
import { whatDiffers } from '../../lib/versions';

/** ארבעה שמות, כדי שתזהה את הספר שלה */
const someOf = (names: string[]) => names.slice(0, 4).join(', ') + (names.length > 4 ? ' ועוד' : '');

interface Props {
  recipes: Recipe[];
  /** טלפון חדש: אין בו עוד שום דבר שלה, ולכן גם לא מציעים עותקים שהוא שמר לבד */
  newPhone?: boolean;
  onClose: () => void;
  onRestore: (copy: CopyContent, newPhone: boolean) => Promise<void>;
}

/** להחזיר מתכונים מתוך עותק: בוחרים עותק, רואים מה יקרה, ורק אז מאשרים */
export default function RestoreSheet({ recipes, newPhone = false, onClose, onRestore }: Props) {
  const bringBack = useBringBack();
  const [snapshots, setSnapshots] = useState<SnapshotInfo[]>([]);
  const [copy, setCopy] = useState<(CopyContent & { wholeBook: boolean }) | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!newPhone) listSnapshots().then(setSnapshots, () => undefined);
  }, [newPhone]);

  /** wholeBook: אין בטלפון שום דבר שלה, והספר יהיה בדיוק מה שבעותק. עותק שיש בו רק מתכון שהתחילה לא מרוקן את הספר */
  const choose = async (content: CopyContent, wholeBook: boolean) =>
    setCopy({ ...content, wholeBook: wholeBook && content.recipes.length > 0, unfinished: missingDrafts(content.unfinished, await listDrafts(), content.recipes, recipes) });

  /** פעולה אחת בכל פעם, עם הסבר אם היא לא הצליחה */
  const attempt = async (job: () => Promise<void>) => {
    setBusy(true);
    setProblem('');
    try {
      await job();
    } catch (e) {
      setProblem(e instanceof CopyError ? e.message : 'לא הצלחתי להחזיר מהעותק. אפשר לנסות שוב.');
    } finally {
      setBusy(false);
    }
  };

  const plan = copy && previewMerge(recipes, copy.recipes);
  const older = copy ? olderVersions(recipes, copy.recipes) : [];
  const marks = !!copy && bringsMarks(recipes, copy.recipes);
  const useful = !!plan && (copy.wholeBook || plan.added + plan.updated + copy.unfinished.length > 0 || marks);
  const known = new Set(recipes.map((r) => r.id));
  const missing = copy?.recipes.filter((r) => !known.has(r.id)).map((r) => r.title) ?? [];
  const unfinished = copy?.unfinished.map((d) => copy.recipes.find((r) => r.id === d.recipeId)?.title ?? draftName(d)) ?? [];

  return (
    <Sheet
      title={newPhone ? 'להחזיר את הספר' : 'להחזיר מתוך עותק'}
      onClose={onClose}
      canClose={!busy}
      foot={
        useful && (
          <button className="btn btn-primary btn-xl" disabled={busy} onClick={() => attempt(() => onRestore(copy!, copy!.wholeBook))}>
            להחזיר לספר
          </button>
        )
      }
    >
      {problem && (
        <p className="copy-note" role="alert">
          {problem}
        </p>
      )}
      {plan ? (
        <div className="restore-plan">
          {useful ? (
            <ul>
              {copy.wholeBook && (
                <li>
                  <Icon name="book" />
                  <span>
                    <strong>{copy.recipes.length === 1 ? 'בעותק יש מתכון אחד, והוא יהיה בספר' : `בעותק יש ${recipesCount(copy.recipes.length)}, וכולם יהיו בספר`}</strong>
                    <small>{someOf([...copy.recipes.filter(isHers), ...copy.recipes.filter((r) => !isHers(r))].map((r) => r.title))}</small>
                  </span>
                </li>
              )}
              {plan.added > 0 && !copy.wholeBook && (
                <li>
                  <Icon name="plus" />
                  <span>
                    <strong>{plan.added === 1 ? 'מתכון אחד יחזור לספר' : `${recipesCount(plan.added)} יחזרו לספר`}</strong>
                    <small>{someOf(missing)}</small>
                  </span>
                </li>
              )}
              {plan.updated > 0 && !copy.wholeBook && (
                <li>
                  <Icon name="undo" />
                  <strong>{plan.updated === 1 ? 'מתכון אחד יתעדכן' : `${recipesCount(plan.updated)} יתעדכנו`}, כי בעותק יש גרסה חדשה יותר</strong>
                </li>
              )}
              {marks && !copy.wholeBook && (
                <li>
                  <Icon name="heart" />
                  <strong>יחזרו הלבבות, וכמה פעמים בישלת כל מתכון</strong>
                </li>
              )}
              {unfinished.length > 0 && (
                <li>
                  <Icon name="edit" />
                  <span>
                    <strong>יחזור גם מה שהתחלת ועוד לא סיימת</strong>
                    <small>{someOf(unfinished)}</small>
                  </span>
                </li>
              )}
              {plan.kept > 0 && !copy.wholeBook && (
                <li>
                  <Icon name="check" />
                  <span>{plan.kept === 1 ? 'מתכון אחד כבר בספר, ויישאר כמו שהוא' : `${recipesCount(plan.kept)} כבר בספר, ויישארו כמו שהם`}</span>
                </li>
              )}
            </ul>
          ) : (
            <p>כל המתכונים מהעותק הזה כבר בספר.{older.length === 0 && ' אין מה להחזיר.'}</p>
          )}
          {useful && !copy.wholeBook && <p className="hint">שום דבר לא יימחק.</p>}
          {older.length > 0 && (
            <>
              <h3 className="restore-title">{older.length === 1 ? 'מתכון אחד השתנה מאז העותק' : `${recipesCount(older.length)} השתנו מאז העותק`}</h3>
              <p className="hint">בספר נשאר מה שכתוב עכשיו. משהו נמחק בטעות? אפשר להחזיר את מה שהיה בעותק.</p>
              <ul className="settings-rows">
                {older.map(({ version, now }) => (
                  <li key={version.id} className="deleted-row">
                    <span>
                      <strong>{now.title}</strong>
                      <small>{whatDiffers(version, now)}</small>
                    </span>
                    <button className="btn btn-ghost btn-sm" aria-label={`להחזיר את ${now.title} כמו שבעותק`} disabled={busy} onClick={() => attempt(() => bringBack(version))}>
                      להחזיר
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <button className="link-btn" disabled={busy} onClick={() => setCopy(null)}>
            לבחור עותק אחר
          </button>
        </div>
      ) : (
        <>
          <HowTo
            steps={[
              <>
                מוצאים בוואטסאפ או במייל את העותק ששלחת. קוראים לו <b>{PROFILE.appTitle}</b>
              </>,
              isIOS() ? (
                <>
                  לוחצים עליו, אחר כך על סימן השיתוף <Icon name="share" size={22} />, ואז על <b>שמירה בקבצים</b>. וחוזרים לכאן
                </>
              ) : (
                'לוחצים עליו, והוא יורד לטלפון. ואז חוזרים לכאן'
              ),
              <button className={`btn ${newPhone ? 'btn-primary' : 'btn-ghost'}`} disabled={busy} onClick={() => picker.current?.click()}>
                לבחור את העותק
              </button>,
            ]}
          />
          {/* בלי accept: יש טלפונים שמסתירים בגללו גם עותק תקין. התוכן נבדק אחרי הבחירה */}
          <input
            ref={picker}
            type="file"
            hidden
            aria-label="בחירת עותק"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void attempt(async () => choose(await readCopy(file), newPhone || isNewBook(recipes)));
            }}
          />
          {snapshots.length > 0 && (
            <>
              <h3 className="restore-title">עותקים שהטלפון שמר לבד</h3>
              <ul className="settings-rows">
                {snapshots.map((s) => (
                  <li key={s.day}>
                    <button className="restore-row" disabled={busy} onClick={() => attempt(async () => choose({ recipes: await readSnapshot(s.day), unfinished: [] }, false))}>
                      <span>
                        <strong>{timeAgo(s.at)}</strong>
                        <small>{recipesCount(s.count)}</small>
                      </span>
                      <Icon name="chevron" />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </Sheet>
  );
}
