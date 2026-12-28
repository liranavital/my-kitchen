/**
 * החיבור ל-IndexedDB, עם מה שקורה בטלפון אמיתי: אייפון סוגר חיבורים כשהאפליקציה ברקע,
 * חלון אחר יכול לבקש את המאגר, ולפעמים הפתיחה פשוט לא חוזרת.
 * הכלל: פעולה מצליחה רק אחרי שהכול באמת נכתב, וכל כישלון נזרק למי שביקש.
 */
import { noteFault } from './logbook';

interface Database {
  /** פעולה אחת שלמה: או שהכול נכתב, או שכלום. בתוך work מחכים רק ל-ask */
  run<T>(stores: string | string[], mode: IDBTransactionMode, work: (t: IDBTransaction) => Promise<T>): Promise<T>;
}

const OPEN_TIMEOUT = 8000;

/** החיבור אבד באמצע (ולא שהנתונים עצמם נדחו): כדאי לפתוח מחדש ולנסות שוב */
const connectionLost = (e: unknown) => ['InvalidStateError', 'UnknownError', 'AbortError'].includes((e as DOMException | null)?.name ?? '');

export function database(name: string, version: number, upgrade: (db: IDBDatabase) => void): Database {
  let connection: Promise<IDBDatabase> | null = null;

  const open = (onGone: () => void) =>
    new Promise<IDBDatabase>((resolve, reject) => {
      // כשחלון אחר מחזיק גרסה ישנה (blocked) הפתיחה ממתינה עד שהוא משחרר. יותר מזה: עדיף להגיד שלא נפתח
      let late = false;
      const timer = setTimeout(() => {
        late = true;
        reject(new Error(`${name} did not open`));
      }, OPEN_TIMEOUT);
      const req = indexedDB.open(name, version);
      req.onupgradeneeded = () => upgrade(req.result);
      req.onerror = () => {
        clearTimeout(timer);
        reject(req.error);
      };
      req.onsuccess = () => {
        clearTimeout(timer);
        const db = req.result;
        if (late) return db.close();
        db.onclose = onGone;
        db.onversionchange = () => {
          db.close();
          onGone();
        };
        resolve(db);
      };
    });

  const connect = () => {
    if (!connection) {
      const mine: Promise<IDBDatabase> = open(() => {
        if (connection === mine) connection = null;
      });
      connection = mine;
      mine.catch(() => {
        if (connection === mine) connection = null;
      });
    }
    return connection;
  };

  async function attempt<T>(stores: string | string[], mode: IDBTransactionMode, work: (t: IDBTransaction) => Promise<T>): Promise<T> {
    const db = await connect();
    return new Promise<T>((resolve, reject) => {
      // strict: "נשמר" רק כשזה על הדיסק, לא רק בזיכרון של הדפדפן
      const t = db.transaction(stores, mode, { durability: 'strict' });
      let result: T;
      let failure: unknown;
      t.oncomplete = () => resolve(result);
      t.onabort = () => reject(failure ?? t.error ?? new Error('aborted'));
      work(t).then(
        (value) => (result = value),
        (e) => {
          failure = e;
          try {
            t.abort();
          } catch {
            reject(e);
          }
        },
      );
    });
  }

  return {
    async run(stores, mode, work) {
      try {
        return await attempt(stores, mode, work).catch((e) => {
          if (!connectionLost(e)) throw e;
          const old = connection;
          connection = null;
          old?.then((db) => db.close()).catch(() => undefined);
          return attempt(stores, mode, work);
        });
      } catch (e) {
        noteFault(e);
        throw e;
      }
    },
  };
}

/** בקשה אחת בתוך פעולה. כישלון שלה לא מפיל את השאר מעצמו: מי שביקש מחליט */
export function ask<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = (e) => {
      e.preventDefault();
      reject(req.error);
    };
  });
}

/** המתכונים. נשאר בגרסה 1 כדי שגם הגרסה הקודמת של האפליקציה תדע לפתוח אותו (DECISIONS 6) */
export const bookDb = database('my-kitchen', 1, (db) => {
  db.createObjectStore('recipes', { keyPath: 'id' });
});

/** כל מה שמסביב למתכונים: מה שנמחק, טיוטות, עותקים אוטומטיים והתמונות שלהם, וסימונים קטנים */
export const extraDb = database('my-kitchen-extra', 1, (db) => {
  db.createObjectStore('trash', { keyPath: 'id' });
  db.createObjectStore('drafts', { keyPath: 'id' });
  db.createObjectStore('snapshots', { keyPath: 'day' });
  db.createObjectStore('images');
  db.createObjectStore('meta');
});

type MetaKey = 'seedVersion' | 'lastCopyAt' | 'lastDownloadAt';
export const getMeta = (key: MetaKey): Promise<number | undefined> => extraDb.run('meta', 'readonly', (t) => ask(t.objectStore('meta').get(key)));
export const setMeta = async (key: MetaKey, value: number): Promise<void> => {
  await extraDb.run('meta', 'readwrite', (t) => ask(t.objectStore('meta').put(value, key)));
};
