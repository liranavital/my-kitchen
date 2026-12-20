import { navigate, type Route } from '../hooks/useHashRoute';
import Icon, { type IconName } from './Icon';

const TABS: { path: string; route: Route['name']; label: string; icon: IconName }[] = [
  { path: '/', route: 'home', label: 'מתכונים', icon: 'book' },
  { path: '/fridge', route: 'fridge', label: 'מה יש לי?', icon: 'fridge' },
  { path: '/shopping', route: 'shopping', label: 'קניות', icon: 'cart' },
  { path: '/book', route: 'book', label: 'הספר שלי', icon: 'person' },
];

export const TAB_ROUTES = new Set(TABS.map((t) => t.route));

/** סרגל לשוניות צף בסגנון iOS 26 – "זכוכית" מעל התוכן */
export default function TabBar({ route, shoppingCount }: { route: Route; shoppingCount: number }) {
  return (
    <nav className="tab-bar" aria-label="ניווט ראשי">
      {TABS.map((t) => {
        const active = route.name === t.route;
        return (
          <button
            key={t.path}
            className={`tab ${active ? 'active' : ''}`}
            aria-current={active ? 'page' : undefined}
            onClick={() => {
              if (active) window.scrollTo({ top: 0, behavior: 'smooth' });
              else navigate(t.path, true);
            }}
          >
            <span className="tab-icon">
              <Icon name={t.icon} size={24} />
              {t.route === 'shopping' && shoppingCount > 0 && <span className="tab-badge">{shoppingCount}</span>}
            </span>
            <span className="tab-label">{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
