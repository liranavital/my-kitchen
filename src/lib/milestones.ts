import { PROFILE } from '../data/profile';

/** הודעה חגיגית כשמגיעים למספר עגול של ארוחות שבושלו מהספר */
export function cookedMilestone(total: number): string | null {
  const n = PROFILE.name;
  switch (total) {
    case 1:
      return `הבישול הראשון מהספר – בתאבון, ${n}! 🌸`;
    case 5:
      return `5 ארוחות מהספר! המטבח פורח 🌸`;
    case 10:
      return `10 ארוחות מהספר 🌸`;
    case 25:
      return `25 ארוחות מהספר 🌸`;
    case 50:
      return `50 ארוחות! חצי מאה של טעמים 🌸`;
    case 100:
      return `100 ארוחות מהספר, ${n} ❤️`;
    default:
      return total > 100 && total % 100 === 0 ? `${total} ארוחות מהספר 🌸` : null;
  }
}
