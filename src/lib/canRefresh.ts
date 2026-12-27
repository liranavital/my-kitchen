import { parseHash } from '../hooks/useHashRoute';
import { isAway } from './away';
import { hasLayers } from './layers';

const BUSY_SCREENS = new Set(['new', 'edit', 'cook', 'import']);

/** אפשר לטעון את האפליקציה מחדש בלי להפריע? לא באמצע כתיבה, בישול או טיימר, ולא כשחלון פתוח: של הספר, או של הטלפון */
export function canRefresh(
  hash = location.hash,
  storage: Pick<Storage, 'getItem'> = localStorage,
  focused: Element | null = document.activeElement,
  open = hasLayers() || isAway(),
): boolean {
  if (open) return false;
  if (BUSY_SCREENS.has(parseHash(hash).name)) return false;
  if (focused?.matches('input, textarea')) return false;
  return (storage.getItem('mk:timers') ?? '[]') === '[]';
}
