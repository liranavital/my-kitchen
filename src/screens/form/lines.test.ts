import { describe, expect, it } from 'vitest';
import { fromLines, insertAfter, moveLine, newLine, putBack, removeLine, replaceLine, splitPasted, toLines } from './lines';

const texts = (l: { text: string }[]) => l.map((x) => x.text);

describe('עורך השורות', () => {
  it('always offers one empty row, and drops empty rows when saving', () => {
    expect(texts(toLines())).toEqual(['']);
    expect(texts(toLines([]))).toEqual(['']);
    expect(fromLines([newLine('  2  כוסות קמח '), newLine('  '), newLine('מלח')])).toEqual(['2 כוסות קמח', 'מלח']);
  });

  it('כותרת מקבלת נקודתיים לבד, וכותרת ריקה לא נשמרת', () => {
    expect(fromLines([newLine('לבצק', true), newLine('קמח'), newLine('לרוטב :', true), newLine(' ', true)])).toEqual(['לבצק:', 'קמח', 'לרוטב:']);
  });

  it('splits pasted text into rows, without bullets or numbering, and keeps amounts', () => {
    expect(splitPasted('• 2 כוסות קמח\n- 3 ביצים\r\n\n1. מערבבים\n2) אופים')).toEqual(['2 כוסות קמח', '3 ביצים', 'מערבבים', 'אופים']);
    expect(splitPasted('🥚 2 ביצים\n✅ כוס קמח')).toEqual(['2 ביצים', 'כוס קמח']);
    expect(splitPasted('1.5 ק"ג תפוחי אדמה\n½ כפית מלח\n10 ביצים')).toEqual(['1.5 ק"ג תפוחי אדמה', '½ כפית מלח', '10 ביצים']);
  });

  it('replaces one row with several, keeping its identity', () => {
    const lines = toLines(['א', '', 'ב']);
    const next = replaceLine(lines, lines[1].id, ['1', '2']);
    expect(texts(next)).toEqual(['א', '1', '2', 'ב']);
    expect(next[1].id).toBe(lines[1].id);
    expect(new Set(next.map((l) => l.id)).size).toBe(4);
  });

  it('puts a removed row back where it was, without touching what was written since', () => {
    const lines = toLines(['א', 'ב', 'ג']);
    const after = insertAfter(removeLine(lines, lines[1].id), null, newLine('חדש'));
    expect(texts(putBack(after, lines[1], 1))).toEqual(['א', 'ב', 'ג', 'חדש']);
    expect(texts(putBack(removeLine([lines[0]], lines[0].id), lines[0], 0))).toEqual(['א']);
  });

  it('inserts, removes and moves rows', () => {
    const lines = toLines(['א', 'ב', 'ג']);
    expect(texts(insertAfter(lines, lines[0].id, newLine('חדש')))).toEqual(['א', 'חדש', 'ב', 'ג']);
    expect(texts(insertAfter(lines, null, newLine('חדש')))).toEqual(['א', 'ב', 'ג', 'חדש']);
    expect(texts(removeLine(lines, lines[1].id))).toEqual(['א', 'ג']);
    expect(texts(removeLine([lines[0]], lines[0].id))).toEqual(['']);
    expect(texts(moveLine(lines, lines[2].id, -1))).toEqual(['א', 'ג', 'ב']);
    expect(moveLine(lines, lines[0].id, -1)).toBe(lines);
    expect(moveLine(lines, lines[2].id, 1)).toBe(lines);
  });
});
