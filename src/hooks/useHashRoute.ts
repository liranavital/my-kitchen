import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { watchLayers, withoutLayers } from '../lib/layers';
import { showOnScreen } from './useNear';
import { CATEGORIES, type CategoryId } from '../types';

export type Route =
  | { name: 'home' }
  | { name: 'category'; category: CategoryId | 'favorites' }
  | { name: 'what' }
  | { name: 'add' }
  | { name: 'shopping' }
  | { name: 'settings' }
  | { name: 'recipe'; id: string }
  | { name: 'cook'; id: string }
  | { name: 'edit'; id: string }
  /** הטופס למתכון חדש, פתוח על טיוטה שכבר נשמרה (lib/drafts.ts) */
  | { name: 'new'; draftId: string }
  /** מתכון ששלחו מהמשפחה, דחוס בתוך הקישור */
  | { name: 'import'; data: string };

const HOME: Route = { name: 'home' };

function decode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

export function parseHash(hash: string): Route {
  const [first, second, third] = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decode);
  switch (first) {
    case 'recipe':
      if (!second) return HOME;
      if (third === 'cook') return { name: 'cook', id: second };
      if (third === 'edit') return { name: 'edit', id: second };
      return { name: 'recipe', id: second };
    case 'category':
      return second === 'favorites' || CATEGORIES.some((c) => c.id === second) ? { name: 'category', category: second as CategoryId | 'favorites' } : HOME;
    case 'new':
      return second ? { name: 'new', draftId: second } : { name: 'add' };
    case 'import':
      return second ? { name: 'import', data: second } : HOME;
    case 'what':
    case 'fridge': // השם בגרסה 1
      return { name: 'what' };
    case 'settings':
    case 'book': // השם בגרסה 1
      return { name: 'settings' };
    case 'add':
    case 'shopping':
      return { name: first };
    default:
      return HOME;
  }
}

const ROUTE_EVENT = 'mk:route';
type Direction = 'forward' | 'back' | 'tab' | 'none';
let pending: Direction = 'forward';

/** מעבר מונפש בין מסכים (View Transitions – נתמך בספארי 18) */
function transition(update: () => void, dir: Direction) {
  type VT = { ready?: Promise<void>; finished?: Promise<void>; updateCallbackDone?: Promise<void> };
  const doc = document as Document & { startViewTransition?: (cb: () => void) => VT };
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!doc.startViewTransition || reduced || dir === 'none') return update();
  document.documentElement.dataset.nav = dir;
  // מעבר שנקטע (סיבוב מסך, ניווט מהיר) הוא לא שגיאה – רק מוותרים על האנימציה
  const vt = doc.startViewTransition(update);
  const ignore = () => undefined;
  vt?.ready?.catch(ignore);
  vt?.finished?.catch(ignore);
  vt?.updateCallbackDone?.catch(ignore);
}

export function useHashRoute(): Route {
  const [opened] = useState(() => location.hash);
  const [route, setRoute] = useState<Route>(() => parseHash(opened));
  useEffect(() => {
    let lastHash = opened;
    // חזרה לרשימה חוזרת לאותו מקום שבו היא עמדה. הדפדפן לא יודע לעשות את זה לבד כשהמסך מצויר מחדש
    history.scrollRestoration = 'manual';
    const scrolledTo = new Map<string, number>();
    const apply = (dir: Direction) => {
      // חזרה אחורה מפעילה גם popstate וגם hashchange – מטפלים פעם אחת
      if (location.hash === lastHash) return;
      scrolledTo.set(lastHash, window.scrollY);
      lastHash = location.hash;
      // בספארי זה נקבע לכל תחנה בנפרד, ומסך שנפתח מקישור מתחיל בלי זה: סגירת חלון הייתה מקפיצה אותה לראש המסך
      history.scrollRestoration = 'manual';
      const goingBack = dir === 'back' || dir === 'none';
      transition(() => {
        flushSync(() => setRoute(parseHash(location.hash)));
        window.scrollTo(0, goingBack ? (scrolledTo.get(location.hash) ?? 0) : 0);
        flushSync(showOnScreen);
      }, dir);
    };
    const onNav = () => apply(pending);
    // בהחלקה מהקצה בספארי הדפדפן כבר מנפיש את החזרה – אז בלי אנימציה נוספת משלנו
    const onPop = (e: Event) => {
      if (goingHome) {
        // קודם נסגר החלון שמעל המסך, וגם זו חזרה. עוד לא הגענו לתחנה הראשונה
        if (depth() > 0) return;
        // המעבר הביתה הוא כמו לחיצה על לשונית, גם אם הדפדפן חוזר בשבילו אחורה
        if (isHome()) apply('tab');
        return arriveHome();
      }
      apply((e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition ? 'none' : 'back');
    };
    watchLayers();
    window.addEventListener('hashchange', onPop);
    window.addEventListener('popstate', onPop);
    window.addEventListener(ROUTE_EVENT, onNav);
    // הכתובת השתנתה אחרי שהמסך צויר ולפני שהתחלנו להקשיב. בלי זה היא הייתה נשארת במסך הראשון
    if (location.hash !== lastHash) {
      lastHash = location.hash;
      setRoute(parseHash(lastHash));
    }
    return () => {
      window.removeEventListener('hashchange', onPop);
      window.removeEventListener('popstate', onPop);
      window.removeEventListener(ROUTE_EVENT, onNav);
    };
  }, [opened]);
  return route;
}

/** לרכיבים שרק צריכים לדעת שעברו מסך. מחזיר פונקציה שמפסיקה להקשיב */
export function onLeaveScreen(leave: () => void): () => void {
  const here = location.hash;
  // סגירה של חלון היא גם "חזרה", אבל המסך נשאר אותו מסך
  const check = () => location.hash !== here && leave();
  window.addEventListener(ROUTE_EVENT, check);
  window.addEventListener('popstate', check);
  return () => {
    window.removeEventListener(ROUTE_EVENT, check);
    window.removeEventListener('popstate', check);
  };
}

/** d: כמה תחנות יש מאחור. from: מאיזה מסך הגיעו לכאן */
const station = () => (history.state ?? {}) as { d?: number; from?: string };
const depth = (): number => station().d ?? 0;
const replaceStation = (hash: string, d = depth()) => history.replaceState({ d, from: station().from }, '', hash);

/** בדרך הביתה, דרך כל התחנות שנוספו */
let goingHome = false;
const isHome = () => parseHash(location.hash).name === 'home';

function replaceWith(hash: string) {
  pending = 'tab';
  replaceStation(hash);
  window.dispatchEvent(new Event(ROUTE_EVENT));
}

/** הספר הוא תמיד התחנה הראשונה. לכן מכל לשונית חזרה של הטלפון מגיעה אליו, ורק ממנו יוצאים מהאפליקציה */
function goHome() {
  // לחיצה כפולה מהירה: החזרה השנייה הייתה יוצאת מהאפליקציה
  if (goingHome) return;
  goingHome = true;
  history.go(-depth());
  // הדפדפן לא תמיד זוכר את התחנות (למשל אחרי ששחזר את החלון). אז פשוט עוברים
  window.setTimeout(arriveHome, 400);
}
function arriveHome() {
  if (goingHome && !isHome()) replaceWith('#/');
  goingHome = false;
}

/** replace=true: בלי להוסיף להיסטוריה (מעבר בין לשוניות, או אחרי שמירה) */
export function navigate(path: string, replace = false) {
  withoutLayers(() => {
    const hash = `#${path}`;
    if (replace && path === '/' && depth() > 0) return goHome();
    if (replace && path !== '/' && isHome() && depth() === 0) {
      pending = 'tab';
      history.pushState({ d: 1, from: location.hash }, '', hash);
      window.dispatchEvent(new Event(ROUTE_EVENT));
      return;
    }
    pending = replace ? 'tab' : 'forward';
    if (replace) replaceStation(hash);
    else history.pushState({ d: depth() + 1, from: location.hash }, '', hash);
    window.dispatchEvent(new Event(ROUTE_EVENT));
  });
}

/** חזרה אחורה בתוך האפליקציה – או למסך הבית אם נכנסו ישירות לקישור */
export function goBack(fallback = '/') {
  withoutLayers(() => {
    if (depth() > 0) return history.back();
    showInstead(fallback);
  });
}

function showInstead(path: string) {
  pending = 'back';
  replaceStation(`#${path}`);
  window.dispatchEvent(new Event(ROUTE_EVENT));
}

/**
 * חזרה למסך מסוים, גם כשלא הגיעו ממנו. "חזרה למתכון" אחרי שעברה בין שני סירים
 * הייתה מחזירה אותה לבישול של הסיר השני, ומהמסך הראשי היא הייתה חוזרת לשם ולא למתכון.
 */
export function backTo(path: string) {
  withoutLayers(() => {
    if (depth() > 0 && station().from === `#${path}`) return history.back();
    showInstead(path);
  });
}
