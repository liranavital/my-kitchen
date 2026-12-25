import { beforeEach, expect, it, vi } from 'vitest';
import { newPhone } from '../test/phone';
import { chooseTextSize, getTextSize, sizeForPhone, TEXT_SIZES } from './prefs';

beforeEach(newPhone);

it('הגודל הראשון הוא הקרוב ביותר למה שנבחר בהגדרות האייפון', () => {
  // הגדלים של אייפון: קטן 14 עד 16, רגיל 17, ואז 19, 21, 23, ובנגישות עד 53
  expect([14, 16, 17].map(sizeForPhone)).toEqual(['normal', 'normal', 'normal']);
  expect(sizeForPhone(19)).toBe('large');
  expect([21, 23, 28, 53].map(sizeForPhone)).toEqual(['xlarge', 'xlarge', 'xlarge', 'xlarge']);
  expect(sizeForPhone(NaN)).toBe('normal');
});

it('מה שהיא בחרה קודם נשמר, ותוכן לא מוכר לא מפריע', () => {
  vi.stubGlobal('CSS', { supports: () => false });
  expect(getTextSize()).toBe('normal');
  for (const { id } of TEXT_SIZES) {
    localStorage.setItem('mk:textSize', id);
    expect(getTextSize()).toBe(id);
  }
  localStorage.setItem('mk:textSize', 'toString');
  expect(getTextSize()).toBe('normal');
});

it('גם כשאין מקום לשמור, הגודל משתנה מיד', () => {
  const style = { fontSize: '' };
  vi.stubGlobal('document', { documentElement: { style } });
  chooseTextSize('large');
  expect(localStorage.getItem('mk:textSize')).toBe('large');
  vi.stubGlobal('localStorage', { setItem: () => { throw new DOMException('full', 'QuotaExceededError'); } });
  chooseTextSize('xlarge');
  expect(style.fontSize).toBe('130%');
});
