import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearLocalStorage } from '../test/phone';
import { logbookText, noteDay, noteFault, readLogbook } from './logbook';

const at = (day: number, hour = 12) => new Date(2026, 2, day, hour).getTime();
const saved = () => localStorage.getItem('mk:logbook') ?? '';

/** תקלה כמו שהיא נראית בטלפון, עם שם של מתכון בכל מקום שאפשר */
function crash(message = 'עוגת השוקולד של סבתא', stack?: string) {
  const e = new TypeError(message);
  e.stack = stack ?? `TypeError: ${message}\n    at Card (https://x.example/assets/index-Ab_12.js:3:4567)\n    at https://x.example/assets/index-Ab_12.js:9:10\n    at עוגת (https://x.example/assets/vendor-9.js:1:2)\n    at https://x.example/assets/vendor-9.js:1:3`;
  return e;
}

beforeEach(() => {
  clearLocalStorage();
  vi.stubGlobal('location', { hash: '#/recipe/chocolate-cake-of-savta' });
});

describe('היומן', () => {
  it('רושם כל יום פעם אחת, לפי השעון של הטלפון', () => {
    for (const now of [at(1, 0), at(1, 23), at(2), at(2)]) noteDay(now);
    expect(readLogbook().days).toEqual(['2026-03-01', '2026-03-02']);
  });

  it('שום דבר מהמתכון לא נכנס: לא השם, לא הכתובת שלו, ולא מה שכתוב בתקלה', () => {
    noteFault(crash(), at(1));
    noteFault(crash('Chocolate cake', 'TypeError: Chocolate cake\n@https://x.example/assets/index-Ab_12.js:3:9'), at(1));
    noteFault('עוגת שוקולד', at(1));
    noteFault({ name: 'עוגת שוקולד', stack: 'עוגת שוקולד' }, at(1));
    noteFault({ name: 'Chocolate cake', stack: 5 }, at(1));
    noteFault(null, at(1));
    expect(readLogbook().faults).toEqual([
      { day: '2026-03-01', screen: 'recipe', kind: 'TypeError', where: 'index-Ab_12.js:3:4567 < index-Ab_12.js:9:10 < vendor-9.js:1:2', times: 1 },
      { day: '2026-03-01', screen: 'recipe', kind: 'TypeError', where: 'index-Ab_12.js:3:9', times: 1 },
      { day: '2026-03-01', screen: 'recipe', kind: 'UnknownError', where: '', times: 4 },
    ]);
    for (const text of [saved(), logbookText()]) expect(text).not.toMatch(/עוגת|שוקולד|סבתא|chocolate|cake/i);
  });

  it('אותה תקלה באותו יום היא שורה אחת, והיומן לא גדל בלי סוף', () => {
    for (let i = 0; i < 500; i++) noteFault(crash(), at(1));
    expect(readLogbook().faults).toHaveLength(1);
    expect(readLogbook().faults[0].times).toBe(500);
    for (let i = 1; i <= 400; i++) {
      noteDay(at(i));
      noteFault(crash('x', `at https://x.example/assets/index.js:1:${i}`), at(i));
    }
    expect(readLogbook().days).toHaveLength(60);
    expect(readLogbook().faults).toHaveLength(20);
    expect(readLogbook().faults.at(-1)?.where).toBe('index.js:1:400');
    expect(saved().length).toBeLessThan(6000);
  });

  it('זיכרון חסום או פגום לא מפריע לכלום', () => {
    for (const bad of ['{', 'null', '5', '[]', '{"days":5,"faults":{}}', '{"days":["עוגה",3],"faults":[null,5,{"day":"2026-03-01","screen":"עוגה","kind":"TypeError","where":"","times":1}]}']) {
      localStorage.setItem('mk:logbook', bad);
      expect(readLogbook(), bad).toEqual({ days: [], faults: [] });
      noteDay(at(1));
      expect(readLogbook().days, bad).toEqual(['2026-03-01']);
    }
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError');
      },
    });
    expect(() => (noteDay(), noteFault(crash()))).not.toThrow();
    vi.stubGlobal('localStorage', undefined);
    expect(() => (noteDay(), noteFault(crash()))).not.toThrow();
    expect(readLogbook()).toEqual({ days: [], faults: [] });
  });

  it('מה שנשלח קצר וקריא', () => {
    noteDay(at(1));
    noteDay(at(2));
    noteFault(crash(), at(2));
    noteFault(crash(), at(2));
    const agent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_3_1 like Mac OS X) AppleWebKit/605.1.15';
    expect(logbookText(readLogbook(), agent)).toBe(
      ['איך הספר עובד אצלי', 'הטלפון: iPhone OS 18.3.1', 'פתחתי את הספר ב-2 ימים: 1.3, 2.3', 'תקלות:', '2.3 | recipe | TypeError | 2 פעמים | index-Ab_12.js:3:4567 < index-Ab_12.js:9:10 < vendor-9.js:1:2'].join('\n'),
    );
    expect(logbookText({ days: [], faults: [] }, 'x')).toBe('איך הספר עובד אצלי\nהטלפון: לא ידוע\nעוד לא נרשמו ימים\nלא היו תקלות');
  });
});
