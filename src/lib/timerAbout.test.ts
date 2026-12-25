import { describe, expect, it } from 'vitest';
import { timerAbout } from './timerAbout';
import { detectDurations } from './timers';

const about = (step: string) => detectDurations(step).map((d) => timerAbout(step, d));

describe('על מה הטיימר', () => {
  it('המילים שליד הזמן, מאותו משפט בלבד', () => {
    expect(about('מוסיפים שום ופלפל. מטגנים עוד 3 דקות.')).toEqual(['מטגנים עוד 3 דקות']);
    expect(about('לאפות 20 דקות, להפוך ולאפות עוד 40 דקות')).toEqual(['לאפות 20 דקות', 'להפוך ולאפות עוד 40 דקות']);
  });
  it('משפט ארוך מתקצר מההתחלה', () => {
    expect(about('מחממים שמן זית במחבת רחבה ומטגנים את הבצל 5 דקות עד שהוא שקוף')).toEqual(['…במחבת רחבה ומטגנים את הבצל 5 דקות']);
  });
});
