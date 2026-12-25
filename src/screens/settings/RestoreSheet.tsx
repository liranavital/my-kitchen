import { useEffect, useRef, useState } from 'react';
import type { Recipe } from '../../types';
import HowTo from '../../components/HowTo';
import Icon from '../../components/Icon';
import Sheet from '../../components/Sheet';
import { PROFILE } from '../../data/profile';
import { CopyError, previewMerge, readCopy, recipesCount } from '../../lib/backup';
import { timeAgo } from '../../lib/cooked';
import { isIOS } from '../../lib/install';
import { listSnapshots, readSnapshot, type SnapshotInfo } from '../../lib/snapshots';

interface Props {
  recipes: Recipe[];
  /** טלפון חדש: אין בו עוד שום דבר שלה, ולכן גם לא מציעים עותקים שהוא שמר לבד */
  newPhone?: boolean;
  onClose: () => void;
  onRestore: (list: Recipe[]) => Promise<void>;
}

/** להחזיר מתכונים מתוך עותק: בוחרים עותק, רואים מה יקרה, ורק אז מאשרים */
export default function RestoreSheet({ recipes, newPhone = false, onClose, onRestore }: Props) {
  const [snapshots, setSnapshots] = useState<SnapshotInfo[]>([]);
  const [copy, setCopy] = useState<Recipe[] | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!newPhone) listSnapshots().then(setSnapshots, () => undefined);
  }, []);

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

  const plan = copy && previewMerge(recipes, copy);
  const useful = !!plan && plan.added + plan.updated > 0;
  const known = new Set(recipes.map((r) => r.id));
  const missing = copy?.filter((r) => !known.has(r.id)).map((r) => r.title) ?? [];

  return (
    <Sheet
      title={newPhone ? 'להחזיר את הספר' : 'להחזיר מתוך עותק'}
      onClose={onClose}
      canClose={!busy}
      foot={
        useful && (
          <button className="btn btn-primary btn-xl" disabled={busy} onClick={() => attempt(() => onRestore(copy!))}>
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
              {plan.added > 0 && (
                <li>
                  <Icon name="plus" />
                  <span>
                    <strong>{plan.added === 1 ? 'מתכון אחד יחזור לספר' : `${recipesCount(plan.added)} יחזרו לספר`}</strong>
                    <small>
                      {missing.slice(0, 4).join(', ')}
                      {missing.length > 4 && ' ועוד'}
                    </small>
                  </span>
                </li>
              )}
              {plan.updated > 0 && (
                <li>
                  <Icon name="undo" />
                  <strong>{plan.updated === 1 ? 'מתכון אחד יתעדכן' : `${recipesCount(plan.updated)} יתעדכנו`}, כי בעותק יש גרסה חדשה יותר</strong>
                </li>
              )}
              {plan.kept > 0 && !newPhone && (
                <li>
                  <Icon name="check" />
                  <span>{plan.kept === 1 ? 'מתכון אחד כבר בספר, ויישאר כמו שהוא' : `${recipesCount(plan.kept)} כבר בספר, ויישארו כמו שהם`}</span>
                </li>
              )}
            </ul>
          ) : (
            <p>כל המתכונים מהעותק הזה כבר בספר. אין מה להחזיר.</p>
          )}
          {useful && <p className="hint">שום דבר לא יימחק.</p>}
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
              if (file) void attempt(async () => setCopy(await readCopy(file)));
            }}
          />
          {snapshots.length > 0 && (
            <>
              <h3 className="restore-title">עותקים שהטלפון שמר לבד</h3>
              <ul className="settings-rows">
                {snapshots.map((s) => (
                  <li key={s.day}>
                    <button className="restore-row" disabled={busy} onClick={() => attempt(async () => setCopy(await readSnapshot(s.day)))}>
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
