import { useEffect, useRef, useState } from 'react';
import type { RecipeDraft } from '../../types';
import HowTo from '../../components/HowTo';
import Sheet from '../../components/Sheet';
import { navigate } from '../../hooks/useHashRoute';
import { useSessionState } from '../../hooks/useSessionState';
import { understandPaste, withPageDetails, type PastedText } from '../../lib/pasted';
import { draftHasContent, normalizeSource } from '../../lib/recipe';
import { IMPORT_HELP, importFromLink, ImportFailure, type ImportErrorCode } from '../../lib/webImport';
import Waiting from './Waiting';

/** about: מה לא בטוח במה שנקרא, ומתכונים נוספים שהיו באותה הודעה */
export type OpenForm = (draft: RecipeDraft, about?: Partial<Pick<PastedText, 'unsure' | 'more'>>) => Promise<void>;

interface Failure {
  code: ImportErrorCode;
  url: string;
  /** מה שכן נקרא מהדף. מצטרף לטקסט שהיא תדביק */
  page: RecipeDraft;
}

const TEXT_KEY = 'mk:paste';
const FAILURE_KEY = 'mk:pasteFailure';
/** רק אחרי שהמתכון באמת נפתח בטופס. ישר מהזיכרון, כי המסך כבר מתחלף ולא יצויר שוב */
const forgetPasted = () => [TEXT_KEY, FAILURE_KEY].forEach((k) => sessionStorage.removeItem(k));

const CAN_READ_CLIPBOARD = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText;

/**
 * תיבה אחת לכל מה ששלחו לה: קישור, הודעה או מתכון מהמשפחה.
 * מה שהודבק נשמר עד שהמתכון נפתח בטופס, גם אם היא יוצאת לאתר וחוזרת.
 */
export default function PasteBox({ incoming, onDraft, onClose }: { incoming: string; onDraft: OpenForm; onClose: () => void }) {
  const [text, setText] = useSessionState(TEXT_KEY, '');
  const [failure, setFailure] = useSessionState<Failure | null>(FAILURE_KEY, null);
  const [loading, setLoading] = useState('');
  const [tip, setTip] = useState('');
  /** הטקסט שלא נראה כמו מתכון, ומה שבכל זאת הובן ממנו: אם טעינו, היא יכולה להמשיך איתו */
  const [rejected, setRejected] = useState<{ text: string; found: PastedText } | null>(null);
  const request = useRef<AbortController>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  /** סגרה: מה שהדביקה נשאר, אבל ההודעה הבאה כבר לא קשורה לדף שלא נפתח */
  const close = () => {
    sessionStorage.removeItem(FAILURE_KEY);
    onClose();
  };

  const openForm: OpenForm = async (draft, about) => {
    await onDraft(draft, about);
    forgetPasted();
  };

  const work = async (value: string, lastFailure = failure) => {
    setText(value);
    setTip('');
    setRejected(null);
    let found = understandPaste(value);
    // היא הדביקה את המתכון ליד הקישור שלא נפתח: עכשיו הטקסט הוא העיקר
    if (found.kind === 'link' && found.url === lastFailure?.url) {
      const rest = understandPaste(value.replace(/(?:https?:\/\/|www\.)\S+/gi, ' '));
      if (rest.kind === 'text') found = rest;
    }
    if (found.kind === 'empty') return;
    if (found.kind === 'text') {
      const read = { ...found, draft: withPageDetails(found.draft, lastFailure?.page) };
      // לא פותחים טופס עם הודעה שאינה מתכון, ולא מוחקים את מה שהדביקה
      return found.isRecipe ? openForm(read.draft, read) : setRejected({ text: value, found: read });
    }
    if (found.kind === 'shared') {
      forgetPasted();
      return navigate(`/import/${found.data}`);
    }
    await bring(found.url);
  };

  const bring = async (url: string) => {
    request.current?.abort();
    const current = new AbortController();
    request.current = current;
    setFailure(null);
    try {
      setLoading(new URL(url).hostname.replace(/^www\./, ''));
    } catch {
      return setFailure({ code: 'bad_url', url, page: {} });
    }
    try {
      const { draft, unsure } = await importFromLink(url, { signal: current.signal });
      await openForm(draft, { unsure });
    } catch (err) {
      if (err instanceof ImportFailure) setFailure({ code: err.code, url, page: { source: normalizeSource({ url }), ...err.partial } });
    } finally {
      // ביטול ואז ניסיון חדש: הניסיון הישן לא נוגע במסך
      if (request.current === current) setLoading('');
    }
  };

  useEffect(() => {
    if (incoming) void work(incoming, null);
    return () => request.current?.abort();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- פעם אחת כשהתיבה נפתחת. ציור מחדש לא מביא את אותו קישור שוב
  }, []);

  const paste = async () => {
    try {
      const copied = await navigator.clipboard.readText();
      if (copied.trim()) return void (await work(copied));
      setTip('אין מה להדביק. קודם מעתיקים את הקישור או את ההודעה, ואז חוזרים לכאן.');
    } catch {
      // הטלפון לא הרשה. מדביקים ביד, באותו מקום
      setTip('לוחצים לחיצה ארוכה בתוך המסגרת, ואז "הדבקה".');
      box.current?.focus();
    }
  };

  if (loading)
    return (
      <Sheet title="שלחו לי מתכון" onClose={close} tall>
        <Waiting title="המתכון בדרך אלייך" slow={`האתר ${loading} קצת איטי. עוד רגע.`}>
          <button className="btn btn-ghost" onClick={() => request.current?.abort()}>
            לעצור
          </button>
        </Waiting>
      </Sheet>
    );

  const help = failure && IMPORT_HELP[failure.code];
  const filled = text.trim() !== '';
  const refused = rejected?.text === text ? rejected : null;
  const pasteButton = (primary: boolean) =>
    CAN_READ_CLIPBOARD && (
      <button className={`btn btn-xl ${primary ? 'btn-primary' : 'btn-ghost'}`} onClick={paste}>
        להדביק
      </button>
    );

  // כפתור ראשי אחד: לנסות שוב כשיש טעם, אחרת להמשיך עם מה שכתוב בתיבה (אם זה לא אותו קישור שכבר נכשל)
  const foot = help?.retry ? (
    <button className="btn btn-primary btn-xl" onClick={() => bring(failure!.url)}>
      לנסות שוב
    </button>
  ) : (
    filled &&
    !refused &&
    text.trim() !== failure?.url && (
      <button className="btn btn-primary btn-xl" onClick={() => work(text)}>
        להמשיך
      </button>
    )
  );

  return (
    <Sheet title="שלחו לי מתכון" onClose={close} tall foot={foot}>
      {failure && help ? (
        <div className="paste-failure" role="alert">
          <h3>{help.title}</h3>
          <p>{help.text}</p>
          {help.copy ? (
            <HowTo
              steps={[
                <a className={`btn ${foot ? 'btn-ghost' : 'btn-primary'}`} href={failure.url} target="_blank" rel="noopener noreferrer">
                  לפתוח את הדף
                </a>,
                'מעתיקים שם את המצרכים ואת ההכנה',
                pasteButton(false) || 'חוזרים לכאן ומדביקים למטה',
              ]}
            />
          ) : (
            failure.code !== 'offline' && pasteButton(!foot)
          )}
        </div>
      ) : (
        <>
          <p>מעתיקים הודעה עם מתכון או קישור, ומדביקים כאן. את השאר אני אסדר.</p>
          <p className="hint paste-how">
            <b>איך מעתיקים בוואטסאפ?</b> לוחצים על ההודעה לחיצה ארוכה, ואז "העתקה".
          </p>
          {pasteButton(!foot)}
        </>
      )}
      {(tip || refused) && (
        <div className="paste-tip">
          <p role="status">{refused ? 'לא מצאתי כאן מתכון. אולי הועתקה הודעה אחרת? אפשר להעתיק את ההודעה עם המתכון, ולהדביק שוב.' : tip}</p>
          {refused && draftHasContent(refused.found.draft) && (
            <button className="link-btn" onClick={() => openForm(refused.found.draft, refused.found)}>
              זה כן מתכון, להמשיך איתו
            </button>
          )}
        </div>
      )}
      <label className="field paste-field">
        <span>{failure ? 'מה שהדבקת' : CAN_READ_CLIPBOARD ? 'או לכתוב כאן' : 'להדביק כאן'}</span>
        <textarea ref={box} rows={failure ? 4 : 7} value={text} onChange={(e) => setText(e.target.value)} placeholder="קישור, או מצרכים והכנה" />
      </label>
      {filled && (
        <button
          className="link-btn"
          onClick={() => {
            setText('');
            setFailure(null);
          }}
        >
          לנקות ולהתחיל מחדש
        </button>
      )}
      {failure && (
        <button className="link-btn" onClick={() => openForm(failure.page)}>
          לכתוב את המתכון בעצמי
        </button>
      )}
    </Sheet>
  );
}
