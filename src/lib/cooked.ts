/** "לפני 3 ימים" */
export function timeAgo(ts: number, now = Date.now()): string {
  const day = 24 * 60 * 60 * 1000;
  // round ולא floor: ביום שבו מזיזים את השעון יש 23 שעות
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(ts).setHours(0, 0, 0, 0)) / day);
  if (days <= 0) return 'היום';
  if (days === 1) return 'אתמול';
  if (days === 2) return 'שלשום';
  if (days < 7) return `לפני ${days} ימים`;
  if (days < 14) return 'לפני שבוע';
  if (days < 21) return 'לפני שבועיים';
  if (days < 30) return `לפני ${Math.floor(days / 7)} שבועות`;
  if (days < 60) return 'לפני חודש';
  if (days < 90) return 'לפני חודשיים';
  if (days < 365) return `לפני ${Math.floor(days / 30)} חודשים`;
  return 'לפני יותר משנה';
}

export function cookedSummary(count?: number, last?: number, now = Date.now()): string {
  if (!count || !last) return '';
  const times = count === 1 ? 'פעם אחת' : count === 2 ? 'פעמיים' : `${count} פעמים`;
  return count === 1 ? `בישלת אותו פעם אחת, ${timeAgo(last, now)}` : `בישלת אותו ${times}. בפעם האחרונה ${timeAgo(last, now)}`;
}
