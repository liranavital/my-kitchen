/** שורות העורך (מצרכים או שלבים). המזהה שומר על השדה הנכון בפוקוס כשמוסיפים ומסירים שורות */
export interface Line {
  id: number;
  text: string;
  /** כותרת של חלק ("לבצק"). הנקודתיים נוספות לבד, והיא לא צריכה לדעת עליהן */
  header?: boolean;
}

let nextId = 1;
export const newLine = (text = '', header = false): Line => ({ id: nextId++, text, ...(header && { header }) });

/** תמיד יש לפחות שורה ריקה אחת, כדי שיהיה איפה להתחיל לכתוב */
export const toLines = (texts: string[] = []): Line[] => (texts.length ? texts.map((text) => newLine(text)) : [newLine()]);

export const fromLines = (lines: Line[]): string[] => 
  lines
    .map((l) => l.text.replace(/\s+/g, ' ').trim())
    .map((text, i) => (lines[i].header && text ? `${text.replace(/[\s:]+$/, '')}:` : text))
    .filter(Boolean);

/** טקסט של כמה שורות שהודבק לשורה אחת: מפצל, ומוריד תבליטים ומספור */
export function splitPasted(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:(?:[•·*▪●◦‣☐✓\-–]|\p{Extended_Pictographic}|\p{Emoji_Modifier}|\uFE0F|\u200d)+\s*|\d{1,2}[.)]\s+)/u, '').trim())
    .filter(Boolean);
}

/** מחליף שורה אחת בכמה שורות */
export function replaceLine(lines: Line[], id: number, texts: string[]): Line[] {
  return lines.flatMap((l) => (l.id === id ? texts.map((text, i) => (i === 0 ? { ...l, text } : newLine(text))) : [l]));
}

export function insertAfter(lines: Line[], id: number | null, line: Line): Line[] {
  const at = lines.findIndex((l) => l.id === id);
  return at < 0 ? [...lines, line] : [...lines.slice(0, at + 1), line, ...lines.slice(at + 1)];
}

export function removeLine(lines: Line[], id: number): Line[] {
  const rest = lines.filter((l) => l.id !== id);
  return rest.length ? rest : [newLine()];
}

/** מחזיר שורה שהוסרה למקום שבו הייתה, בלי לגעת במה שנכתב בינתיים */
export function putBack(lines: Line[], line: Line, index: number): Line[] {
  const rest = lines.length === 1 && !lines[0].text ? [] : lines;
  return [...rest.slice(0, index), line, ...rest.slice(index)];
}

export function moveLine(lines: Line[], id: number, by: 1 | -1): Line[] {
  const from = lines.findIndex((l) => l.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= lines.length) return lines;
  const next = [...lines];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
