import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

export type Route =
  | { name: 'home' }
  | { name: 'recipe'; id: string }
  | { name: 'cook'; id: string }
  | { name: 'edit'; id: string }
  | { name: 'new' }
  | { name: 'book' }
  | { name: 'shopping' }
  | { name: 'fridge' }
  | { name: 'import'; data: string };

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '');
  const parts = raw.split('/').filter(Boolean).map(decodeURIComponent);
  switch (parts[0]) {
    case 'recipe':
      if (parts[1] && parts[2] === 'cook') return { name: 'cook', id: parts[1] };
      if (parts[1] && parts[2] === 'edit') return { name: 'edit', id: parts[1] };
      if (parts[1]) return { name: 'recipe', id: parts[1] };
      return { name: 'home' };
    case 'new':
      return { name: 'new' };
    case 'book':
      return { name: 'book' };
    case 'shopping':
      return { name: 'shopping' };
    case 'fridge':
      return { name: 'fridge' };
    case 'import':
      return parts[1] ? { name: 'import', data: parts[1] } : { name: 'home' };
    default:
      return { name: 'home' };
  }
}

const ROUTE_EVENT = 'mk:route';
type Direction = 'forward' | 'back' | 'tab';
let pending: Direction = 'forward';

/** מעבר מונפש בין מסכים (View Transitions – נתמך בספארי 18) */
function transition(update: () => void, dir: Direction) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!doc.startViewTransition || reduced) return update();
  document.documentElement.dataset.nav = dir;
  doc.startViewTransition(update);
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(location.hash));
  useEffect(() => {
    let lastHash = location.hash;
    const apply = (dir: Direction) => {
      // חזרה אחורה מפעילה גם popstate וגם hashchange – מטפלים פעם אחת
      if (location.hash === lastHash) return;
      lastHash = location.hash;
      transition(() => {
        flushSync(() => setRoute(parseHash(location.hash)));
        window.scrollTo(0, 0);
      }, dir);
    };
    const onNav = () => apply(pending);
    const onPop = () => apply('back');
    window.addEventListener('hashchange', onPop);
    window.addEventListener('popstate', onPop);
    window.addEventListener(ROUTE_EVENT, onNav);
    return () => {
      window.removeEventListener('hashchange', onPop);
      window.removeEventListener('popstate', onPop);
      window.removeEventListener(ROUTE_EVENT, onNav);
    };
  }, []);
  return route;
}

function depth(): number {
  return (history.state as { d?: number } | null)?.d ?? 0;
}

/** replace=true: בלי להוסיף להיסטוריה (מעבר בין לשוניות, או אחרי שמירה) */
export function navigate(path: string, replace = false) {
  const hash = `#${path}`;
  pending = replace ? 'tab' : 'forward';
  if (replace) history.replaceState({ d: depth() }, '', hash);
  else history.pushState({ d: depth() + 1 }, '', hash);
  window.dispatchEvent(new Event(ROUTE_EVENT));
}

/** חזרה אחורה בתוך האפליקציה – או למסך הבית אם נכנסו ישירות לקישור */
export function goBack(fallback = '/') {
  if (depth() > 0) history.back();
  else {
    pending = 'back';
    history.replaceState({ d: 0 }, '', `#${fallback}`);
    window.dispatchEvent(new Event(ROUTE_EVENT));
  }
}
