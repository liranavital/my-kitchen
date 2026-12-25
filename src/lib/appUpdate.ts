/**
 * גרסה חדשה של האפליקציה יורדת לבד ברקע, אבל נכנסת רק כשלא רואים:
 * האפליקציה הוסתרה, ואין שום דבר באמצע. אמא לא צריכה לדעת שהיה עדכון, והמסך אף פעם לא קופץ לה מול העיניים.
 */
import { registerSW } from 'virtual:pwa-register';
import { canRefresh } from './canRefresh';

const CHECK_EVERY = 60 * 60 * 1000;

export function keepUpdated() {
  let ready = false;
  let app: ServiceWorkerRegistration | undefined;
  let checked = Date.now();
  const update = registerSW({
    immediate: true,
    onNeedRefresh: () => {
      ready = true;
      if (document.visibilityState === 'hidden' && canRefresh()) void update();
    },
    onRegisteredSW: (_, registration) => (app = registration),
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (ready && canRefresh()) void update();
    } else if (Date.now() - checked > CHECK_EVERY) {
      // אפליקציה שגרה במסך הבית יכולה להישאר פתוחה שבועות, והדפדפן בודק לבד רק כשפותחים אותה מחדש
      checked = Date.now();
      app?.update().catch(() => undefined);
    }
  });
}
