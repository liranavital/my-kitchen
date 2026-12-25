import { PROFILE } from '../data/profile';

/** כמה מילים כשמגיעים למספר עגול של ארוחות שבושלו מהספר */
export function cookedMilestone(total: number): string | null {
  const n = PROFILE.name;
  switch (total) {
    case 1:
      return `הבישול הראשון שלך מהספר, ${n}`;
    case 5:
      return '5 ארוחות מהספר. המטבח פורח';
    case 10:
    case 25:
      return `${total} ארוחות מהספר. כל הכבוד, ${n}`;
    case 50:
      return '50 ארוחות מהספר. חצי מאה של טעמים';
    case 100:
      return `100 ארוחות מהספר, ${n} ❤️`;
    default:
      return total > 100 && total % 100 === 0 ? `${total} ארוחות מהספר, ${n} ❤️` : null;
  }
}
