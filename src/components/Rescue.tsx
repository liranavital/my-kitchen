import { Component, useEffect, useState, type ReactNode } from 'react';
import { PROFILE } from '../data/profile';
import { sceneUrl } from '../lib/art';
import { sendCopy } from '../lib/backup';
import { noteFault } from '../lib/logbook';
import { bookAsStored } from '../lib/storage';

/** תקלה בקוד של מסך אחד לא משאירה דף ריק: יש הסבר רגוע, דרך חזרה לספר, ודרך להוציא ממנו עותק */
export default class Rescue extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };

  static getDerivedStateFromError = () => ({ broken: true });

  componentDidCatch(error: unknown) {
    noteFault(error);
  }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="app">
        <div className="empty-page" role="alert">
          {/* תמונה שלא נטענת פשוט לא מופיעה. היא לא יכולה להפיל את המסך הזה */}
          <img src={sceneUrl('notebook')} alt="" />
          <h1>משהו השתבש לי</h1>
          <p>המתכונים שלך שמורים. צריך רק לפתוח את הספר מחדש.</p>
          <button
            className="btn btn-primary btn-xl"
            onClick={() => {
              location.hash = '/';
              location.reload();
            }}
          >
            לפתוח את הספר
          </button>
          <Quiet>
            <SendBook />
          </Quiet>
        </div>
      </main>
    );
  }
}

/** גם אם העותק עצמו נופל, ההסבר והכפתור שלמעלה נשארים */
class Quiet extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError = () => ({ broken: true });
  render = () => (this.state.broken ? null : this.props.children);
}

/** כשהמסך הראשון נופל בכל פתיחה אין איך להגיע להגדרות, ולכן העותק נשלח מכאן */
function SendBook() {
  /** נקרא מראש: אחרי הלחיצה הטלפון לא נותן לחכות לשום דבר לפני השליחה */
  const [book, setBook] = useState<Awaited<ReturnType<typeof bookAsStored>> | null>(null);
  const [said, setSaid] = useState('');
  const [sending, setSending] = useState(false);
  useEffect(() => {
    bookAsStored().then(setBook, () => undefined);
  }, []);
  if (!book || book.recipes.length + book.unfinished.length === 0) return null;

  const send = async () => {
    // לחיצה שנייה כשחלון השליחה פתוח נדחית, והייתה נראית כמו טלפון שלא יודע לשלוח
    setSending(true);
    const missing = book.whole ? '' : ` חלק מהספר לא נכנס אליו. הוא עדיין בטלפון, וכדאי לספר על זה ל${PROFILE.helper}.`;
    try {
      const result = await sendCopy(book.recipes, Date.now(), book.unfinished, book.whole);
      if (result === 'sent') setSaid('העותק נשלח.' + missing);
      if (result === 'downloaded') setSaid('העותק ירד לטלפון, למקום שנקרא הורדות. כדאי לשלוח אותו משם.' + missing);
    } catch {
      setSaid('לא הצלחתי להכין עותק. אפשר לנסות שוב.');
    } finally {
      setSending(false);
    }
  };
  return (
    <>
      <p>זה חוזר שוב ושוב? אפשר לשלוח מכאן עותק של הספר ל{PROFILE.helper}, ולבקש עזרה.</p>
      <button className="btn btn-block" onClick={send} disabled={sending}>
        לשלוח עותק
      </button>
      <p role="status">{said}</p>
    </>
  );
}
