import { describe, expect, it } from 'vitest';
import { forTime, keepNumbers, splitFractions } from './text';

describe('keepNumbers', () => {
  it('ties a range and its unit together', () => {
    expect(keepNumbers('אופים 6-8 דקות')).toBe('אופים 6\u2060-\u20608\u00a0דקות');
    expect(keepNumbers('½ כוס')).toBe('½\u00a0כוס');
    expect(keepNumbers('⅛ כפית')).toBe('⅛\u00a0כפית');
  });
  it('leaves other text as is', () => {
    expect(keepNumbers('מערבבים היטב - ומגישים')).toBe('מערבבים היטב - ומגישים');
  });
});

it('forTime: מקף רק לפני מספר', () => {
  expect(['20 דקות', 'שעה וחצי', 'חצי שעה'].map(forTime)).toEqual(['ל-20 דקות', 'לשעה וחצי', 'לחצי שעה']);
});

it('splitFractions: רק מספרים שהשבר בהם היה מתהפך', () => {
  const found = (text: string) => splitFractions(keepNumbers(text)).filter((_, i) => i % 2).map((s) => s.replaceAll('\u2060', ''));
  expect(found('3½ כוסות מים, ו-1-1½ כפות סוכר')).toEqual(['3½', '1-1½']);
  expect(found('½-1 כפית, או 1½–2')).toEqual(['½-1', '1½–2']);
  expect(found('½ כוס, 6-8 דקות ב-180 מעלות, 2.5 ק"ג')).toEqual([]);
  expect(splitFractions('בלי כמות')).toEqual(['בלי כמות']);
});
