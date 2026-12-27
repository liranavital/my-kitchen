import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { headersFor, readHeaders } from './pagesHeaders';

const rules = readHeaders(readFileSync('public/_headers', 'utf8'));
const csp = (path: string) => headersFor(rules, path)['Content-Security-Policy'];

describe('הכותרות שהאתר שולח', () => {
  it('הכללים של כל הדפים ושל דף מסוים חלים יחד', () => {
    const both = readHeaders('# הערה\n/*\n  A: 1\n\n/x.js\n  B: https://a.b:1\n/dir/*\n  C: 3');
    expect(headersFor(both, '/x.js')).toEqual({ A: '1', B: 'https://a.b:1' });
    expect(headersFor(both, '/xxjs')).toEqual({ A: '1' });
    expect(headersFor(both, '/dir/a/b')).toEqual({ A: '1', C: '3' });
  });

  it('אף אתר לא יכול להציג את הספר בתוכו, ואי אפשר להריץ קוד שלא שלנו', () => {
    for (const path of ['/', '/index.html', '/assets/index-abc.js']) {
      expect(csp(path)).toContain("frame-ancestors 'none'");
      expect(csp(path)).toContain("default-src 'self'");
      expect(csp(path)).not.toMatch(/script-src|unsafe-eval|https?:/);
    }
  });

  it('עדכון מגיע לטלפון מיד, וקבצים עם שם קבוע נשמרים', () => {
    expect(headersFor(rules, '/sw.js')['Cache-Control']).toBe('no-cache');
    expect(headersFor(rules, '/assets/index-abc.js')['Cache-Control']).toContain('immutable');
  });
});
