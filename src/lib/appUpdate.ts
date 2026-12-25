/**
 * גרסה חדשה של האפליקציה יורדת לבד ברקע, אבל נכנסת רק כשלא רואים:
 * האפליקציה הוסתרה, ואין שום דבר באמצע. אמא לא צריכה לדעת שהיה עדכון, והמסך אף פעם לא קופץ לה מול העיניים.
 */
import { registerSW } from 'virtual:pwa-register';
import { canRefresh } from './canRefresh';

const CHECK_EVERY = 60 * 60 * 1000;

export function keepUpdated() {
  let ready = false;
  /** חלון אחר כבר החליף גרסה. גם החלון הזה צריך להיטען מחדש, אבל רק ברגע שלו */
  let replaced = false;
  let app: ServiceWorkerRegistration | undefined;
  let checked = Date.now();
  const update = registerSW({
    immediate: true,
    onNeedRefresh: () => {
      ready = true;
      refresh();
    },
    onNeedReload: () => {
      replaced = true;
      refresh();
    },
    onRegisteredSW: (_, registration) => (app = registration),
  });
  const refresh = () => {
    if (document.visibilityState !== 'hidden' || !canRefresh()) return;
    if (replaced) location.reload();
    else if (ready) void update();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') refresh();
    else if (Date.now() - checked > CHECK_EVERY) {
      // אפליקציה שגרה במסך הבית יכולה להישאר פתוחה שבועות, והדפדפן בודק לבד רק כשפותחים אותה מחדש
      checked = Date.now();
      app?.update().catch(() => undefined);
    }
  });
}
