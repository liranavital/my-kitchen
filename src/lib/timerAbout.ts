import type { DetectedDuration } from './timers';

const WORDS = 7;

/** המילים שלפני הזמן, עד סימן הפיסוק הקודם: "ומטגנים את הבצל 5 דקות". ככה מזהים איזה טיימר מצלצל */
export function timerAbout(step: string, d: DetectedDuration): string {
  const before = step.slice(0, d.index).split(/[.,;:!?()]\s/).pop()!;
  const words = `${before}${d.text}`.trim().split(/\s+/);
  return words.length > WORDS ? `…${words.slice(-WORDS).join(' ')}` : words.join(' ');
}
