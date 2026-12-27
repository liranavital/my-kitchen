/**
 * המחשב משותף עם פרויקט אחר. עצירה של תהליך לפי שם ("כל ה-node") סוגרת גם את השרת והבדיקות שלו.
 * הסקריפט רץ לפני כל פקודה של Claude Code. פקודה אסורה נעצרת (קוד יציאה 2), וההסבר חוזר לסוכן.
 */
import { pathToFileURL } from 'node:url';

/** תחילת פקודה: תחילת שורה, אחרי ; | & או סוגר, או אחרי פקודה שמריצה פקודה אחרת */
const START = String.raw`(?:^|[\n;|&({\`]|\b(?:do|then|else|sudo|xargs|start|exec|nohup|env|time)\s+(?:-\S+\s+)*|\b(?:cmd|powershell|pwsh|bash|sh|wsl)(?:\.exe)?\b[^\n]*?[\s"'])\s*["']?(?:[\w.:~$%{}-]*[\\/])*`;
const command = (name) => new RegExp(START + name, 'i');

const FORBIDDEN = [
  command(String.raw`taskkill(?:\.exe)?\b`),
  command(String.raw`(?:pkill|killall)\b`),
  // Stop-Process מותר רק לפי מספר. "Stop-Process node" הוא שגיאה ב-PowerShell, אבל הכוונה זהה
  command(String.raw`(?:Stop-Process|spps|kill)\b[^\n;|&]*\s-(?:Name|ProcessName|n)\b`),
  /\b(?:Get-Process|gps|ps)\b[^\n;]*\|[^\n;]*\b(?:Stop-Process|spps|kill)\b/i,
  /\bGet-(?:Process|CimInstance|WmiObject)\b[^\n]*\.(?:Kill|Terminate)\(/i,
  /\bwmic\b[^\n;|&]*\bprocess\b[^\n;|&]*\b(?:delete|terminate)\b/i,
  /\b(?:pgrep|pidof)\b[^\n;]*\|[^\n;]*\bkill\b/i,
  /\bkill\b[^\n;|&]*(?:\$\(|`)\s*(?:pgrep|pidof|ps)\b/i,
];

/** מספר שנמצא לפי שם הוא עדיין עצירה לפי שם: קודם "כל ה-node", ואז עצירה של כל מה שנמצא */
const LOOKUP = /\b(?:Get-Process|gps|pgrep|pidof|Get-CimInstance|Get-WmiObject|tasklist)\b|\bps\s[^\n;]*\|/i;
const KILL_FOUND = [
  command(String.raw`(?:Stop-Process|spps|kill)\b[^\n;|&]*(?:\$(?!!)|\(|\`)`),
  /\|\s*(?:Stop-Process|spps|kill)\b/i,
  /\.(?:Kill|Terminate)\(/i,
];

/** טקסט שנכתב לקובץ או להודעה (heredoc) הוא לא פקודה, אלא אם הוא מוזן ל-shell */
const withoutTexts = (text) =>
  text.replace(/^([^\n]*)<<-?\s*(['"]?)(\w+)\2([^\n]*)\n[\s\S]*?\n\s*\3(?=\n|$)/gm, (all, before, _quote, _tag, after) =>
    /\b(?:bash|sh|zsh|pwsh|powershell|cmd)(?:\.exe)?\s+(?:-\S*\s+)*$/i.test(before) || /\|\s*(?:bash|sh|zsh|pwsh)\b/.test(after) ? all : `${before}${after}`,
  );

export const isForbidden = (raw) => {
  const text = withoutTexts(raw);
  return FORBIDDEN.some((rule) => rule.test(text)) || (LOOKUP.test(text) && KILL_FOUND.some((rule) => rule.test(text)));
};

const WHY = `נחסם: אסור לעצור תהליכים בשם, או עם taskkill. המחשב משותף, ותהליך באותו שם יכול להיות של הפרויקט האחר.
עוצרים רק תהליך שהסשן הזה הפעיל: TaskStop למשימת רקע, או kill / Stop-Process -Id עם המספר שלו.`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let raw = '';
  for await (const part of process.stdin) raw += part;
  let text = '';
  try {
    text = String(JSON.parse(raw).tool_input?.command ?? '');
  } catch {
    // קלט שלא מבינים לא חוסם עבודה
  }
  if (isForbidden(text)) {
    console.error(WHY);
    process.exitCode = 2;
  }
}
