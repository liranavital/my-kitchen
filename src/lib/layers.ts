/**
 * חלון פתוח מעל המסך הוא תחנה בהיסטוריה של הטלפון. כך תנועת החזרה סוגרת אותו,
 * ולא מוציאה אותה מהמסך עם כל מה שסימנה.
 */
interface Layer {
  /** מנסה לסגור. false: עכשיו אסור לסגור, והחלון נשאר. leaving: לא חזרה, אלא יציאה למסך אחר */
  onBack: (leaving: boolean) => boolean;
  /** מעל הכול, גם מעל מה שייפתח אחריו: הצלצול */
  top?: boolean;
}

const layers: Layer[] = [];
/** יש חזרה בדרך. הדפדפן מודיע עליה רק אחר כך */
let returning = false;
let afterwards: (() => void)[] = [];

const state = () => (history.state ?? {}) as { d?: number; layers?: number };
/** כמה תחנות של חלונות יש עכשיו מעל המסך */
const stops = () => state().layers ?? 0;
const addStop = () => history.pushState({ d: (state().d ?? 0) + 1, layers: stops() + 1 }, '');

/** יש חלון פתוח, או כזה שנסגר עכשיו והתחנה שלו עוד לא ירדה. טעינה מחדש באמצע החזרה פשוט מתבטלת */
export const hasLayers = () => layers.length > 0 || returning || stops() > 0;

function drop(count: number) {
  returning = true;
  history.go(-count);
}

/** מוריד תחנות של חלונות שכבר נסגרו בכפתור */
function settle() {
  if (!returning && stops() > layers.length) drop(stops() - layers.length);
}

function onPop() {
  returning = false;
  while (layers.length > stops()) {
    if (!layers[layers.length - 1].onBack(afterwards.length > 0)) {
      addStop();
      break;
    }
    layers.pop();
  }
  const waiting = afterwards;
  afterwards = [];
  waiting.forEach((run) => run());
  settle();
}

/** מחזיר פונקציה לקריאה כשהחלון נסגר */
export function openLayer(onBack: Layer['onBack'], { top = false } = {}): () => void {
  const layer = { onBack, top };
  const under = top ? -1 : layers.findIndex((l) => l.top);
  layers.splice(under < 0 ? layers.length : under, 0, layer);
  if (stops() < layers.length) addStop();
  return () => {
    const i = layers.indexOf(layer);
    if (i >= 0) layers.splice(i, 1);
    // לא מיד: אולי חלון אחר נפתח במקומו, והתחנה עוברת אליו
    window.setTimeout(settle);
  };
}

/** מעבר למסך אחר יוצא מהמסך עצמו, ולא מהחלון שמעליו */
export function withoutLayers(run: () => void) {
  if (!returning && stops() === 0) return run();
  afterwards.push(run);
  if (!returning) drop(stops());
}

/**
 * נקרא בפתיחה. אחרי רענון הדף התחנות נשארות, אבל החלונות כבר סגורים.
 * אין איך להפסיק להקשיב: כשמסך נופל עם חלון פתוח, החזרה שלו מגיעה אחרי שהכול ירד מהמסך.
 */
export function watchLayers() {
  window.addEventListener('popstate', onPop);
  settle();
}
