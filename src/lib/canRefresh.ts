import { parseHash } from '../hooks/useHashRoute';
import { isAway } from './away';
import { hasLayers } from './layers';

const BUSY_SCREENS = new Set(['new', 'edit', 'cook', 'import']);

/**
 * יש על המסך משהו שכתבה ועוד לא נשמר, גם אם המקלדת כבר סגורה. תיבה גדולה מופיעה רק כשכותבים,
 * ושדה קטן נחשב רק כשיש בו מילים.
 */
const isWriting = () =>
  [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('textarea, input:not([type=checkbox], [type=radio], [type=file])')].some(
    (field) => field.matches('textarea') || field.value.trim() !== '',
  );

/** אפשר לטעון את האפליקציה מחדש בלי להפריע? לא באמצע כתיבה, בישול או טיימר, ולא כשחלון פתוח: של הספר, או של הטלפון */
export function canRefresh(
  hash = location.hash,
  storage: Pick<Storage, 'getItem'> = localStorage,
  focused: Element | null = document.activeElement,
  open = hasLayers() || isAway() || isWriting(),
): boolean {
  if (open) return false;
  if (BUSY_SCREENS.has(parseHash(hash).name)) return false;
  if (focused?.matches('input, textarea')) return false;
  return (storage.getItem('mk:timers') ?? '[]') === '[]';
}
