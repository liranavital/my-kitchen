import { useEffect, useState } from 'react';

export type Route =
  | { name: 'home' }
  | { name: 'recipe'; id: string }
  | { name: 'cook'; id: string }
  | { name: 'edit'; id: string }
  | { name: 'new' }
  | { name: 'book' }
  | { name: 'shopping' };

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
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
    default:
      return { name: 'home' };
  }
}

const ROUTE_EVENT = 'mk:route';

export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash(location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    window.addEventListener('popstate', onChange);
    window.addEventListener(ROUTE_EVENT, onChange);
    return () => {
      window.removeEventListener('hashchange', onChange);
      window.removeEventListener('popstate', onChange);
      window.removeEventListener(ROUTE_EVENT, onChange);
    };
  }, []);
  return route;
}

function depth(): number {
  return (history.state as { d?: number } | null)?.d ?? 0;
}

export function navigate(path: string, replace = false) {
  const hash = `#${path}`;
  if (replace) history.replaceState({ d: depth() }, '', hash);
  else history.pushState({ d: depth() + 1 }, '', hash);
  window.dispatchEvent(new Event(ROUTE_EVENT));
}

/** חזרה אחורה בתוך האפליקציה – או למסך הבית אם נכנסו ישירות לקישור */
export function goBack(fallback = '/') {
  if (depth() > 0) history.back();
  else navigate(fallback, true);
}
