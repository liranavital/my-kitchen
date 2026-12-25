import { isVerb, withoutAnd } from './paragraph';
import type { DetectedDuration } from './timers';

const WORDS = 7;

/** המילים שלפני הזמן, עד סימן הפיסוק הקודם: "ומטגנים את הבצל 5 דקות". ככה מזהים איזה טיימר מצלצל */
export function timerAbout(step: string, d: DetectedDuration): string {
  const before = step.slice(0, d.index).split(/[.,;:!?()]\s/).pop()!;
  const words = `${before}${d.text}`.trim().split(/\s+/);
  // "מכסים עם נייר אפייה ומתפיחים עוד 30 דקות", "הכמון והמלח ומערבבים דקה": מתחילים מהפועל האחרון. אחרת זו חצי מחשבה
  const verb = words.reduce((last, w, i) => (isVerb(w) || isVerb(withoutAnd(w)) ? i : last), -1);
  const whole = words.length <= WORDS && (verb < 0 || isVerb(words[0]) || /^ב/.test(words[0]));
  if (whole) return words.join(' ');
  if (words.length - verb <= WORDS) return [withoutAnd(words[verb]), ...words.slice(verb + 1)].join(' ');
  return `…${words.slice(-WORDS).join(' ')}`;
}
