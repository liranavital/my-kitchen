import { navigate, type Route } from '../hooks/useHashRoute';
import Icon, { type IconName } from './Icon';

const TABS: { path: string; route: Route['name']; label: string; icon: IconName }[] = [
  { path: '/', route: 'home', label: 'מתכונים', icon: 'book' },
  { path: '/what', route: 'what', label: 'מה לבשל?', icon: 'pot' },
  { path: '/add', route: 'add', label: 'הוספה', icon: 'plus' },
  { path: '/shopping', route: 'shopping', label: 'קניות', icon: 'cart' },
];

export const TAB_ROUTES = new Set(TABS.map((t) => t.route));

/** ארבע הלשוניות בתחתית: כל האפליקציה במרחק לחיצה */
export default function TabBar({ route, shoppingCount, onHome }: { route: Route; shoppingCount: number; /** "מתכונים" מחזיר תמיד לספר כולו */ onHome: () => void }) {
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
              if (t.route === 'home') onHome();
              if (active) window.scrollTo({ top: 0, behavior: 'smooth' });
              else navigate(t.path, true);
            }}
          >
            <span className="tab-icon">
              <Icon name={t.icon} size={28} />
              {t.route === 'shopping' && shoppingCount > 0 && (
                <span className="tab-badge" aria-label={`${shoppingCount} דברים לקנות`}>
                  {shoppingCount}
                </span>
              )}
            </span>
            <span className="tab-label">{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
