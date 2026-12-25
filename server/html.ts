/**
 * קריאת HTML בלי DOM: ב-Cloudflare Workers אין DOMParser, ולא מוסיפים ספרייה בשביל כמה תגיות.
 * הסריקה קוראת כל תו פעם אחת, כך שגם דף גדול או שבור לא תוקע את השרת.
 */

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ensp: ' ', emsp: ' ', thinsp: ' ', shy: '', zwnj: '', zwj: '', lrm: '', rlm: '',
  ndash: '–', mdash: '–', lsquo: "'", rsquo: "'", ldquo: '"', rdquo: '"', sbquo: ',', bdquo: '"', laquo: '«', raquo: '»', hellip: '…', bull: '•', middot: '·',
  frasl: '/', frac12: '½', frac14: '¼', frac34: '¾', frac13: '⅓', frac23: '⅔', deg: '°', times: '×', eacute: 'é', egrave: 'è', ecirc: 'ê', agrave: 'à', aacute: 'á', acirc: 'â',
  ccedil: 'ç', ntilde: 'ñ', ouml: 'ö', uuml: 'ü', auml: 'ä', iuml: 'ï', icirc: 'î', ocirc: 'ô', oacute: 'ó', iacute: 'í', uacute: 'ú',
};

export function decodeEntities(s: string): string {
  return s.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]{2,8}\d{0,2}));/gi, (whole, dec?: string, hex?: string, name?: string) => {
    if (name) return ENTITIES[name] ?? ENTITIES[name.toLowerCase()] ?? whole;
    const code = dec ? Number(dec) : parseInt(hex!, 16);
    return code >= 32 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : ' ';
  });
}

/** "1<sup>1</sup>/<sub>2</sub>" הוא אחד וחצי ולא 11/2, ו-"180<sup>0</sup>" הוא 180 מעלות */
export const withPlainFractions = (html: string): string =>
  !/<sup/i.test(html)
    ? html
    : html
        .replace(/<sup\b[^<>]{0,200}>\s{0,5}(\d{1,2})\s{0,5}<\/sup>\s{0,5}(?:\/|\u2044|&frasl;|&#8260;)\s{0,5}<sub\b[^<>]{0,200}>\s{0,5}(\d{1,2})\s{0,5}<\/sub>/gi, ' $1/$2 ')
        .replace(/(\d)<sup\b[^<>]{0,200}>\s{0,5}[0o\u00b0]\s{0,5}<\/sup>/gi, '$1°');

const BLOCK_TAG = /<\/?(?:p|div|li|ul|ol|br|h[1-6]|tr|table|section|article|blockquote|dd|dt|dl)\b[^>]*>/gi;
const ANY_TAG = /<\/?[a-z!][^<>]*>/gi;

/**
 * עד סוף התגית האחרונה. אחריה אין ">", וחיפוש של "<p[^>]*>" היה רץ עד סוף הדף
 * מכל "<p" מחדש: דף של 200KB עם "<p <p <p" היה מעסיק את השרת דקות.
 */
export const upToLastTag = (html: string): string => html.slice(0, html.lastIndexOf('>') + 1);

/** מוריד script, style והערות. מה שלא נסגר נשאר, ולא מחפשים את הסגירה שלו שוב ושוב */
function withoutHidden(html: string): string {
  const open = /<(?:(script|style|noscript|template)\b|!--)/gi;
  const unclosed = new Set<string>();
  let out = '';
  let from = 0;
  for (let m = open.exec(html); m; m = open.exec(html)) {
    const name = m[1]?.toLowerCase() ?? '--';
    if (unclosed.has(name)) continue;
    const close = name === '--' ? /-->/g : new RegExp(`</${name}\\s*>`, 'gi');
    close.lastIndex = open.lastIndex;
    if (!close.exec(html)) {
      unclosed.add(name);
      continue;
    }
    out += `${html.slice(from, m.index)} `;
    from = open.lastIndex = close.lastIndex;
  }
  return out + html.slice(from);
}

function withoutTags(html: string): string {
  const s = withPlainFractions(withoutHidden(html));
  const end = upToLastTag(s).length;
  return s.slice(0, end).replace(BLOCK_TAG, '\n').replace(ANY_TAG, ' ') + s.slice(end);
}

/** רווח אחד בין מילים, ובלי רווח לפני סימן פיסוק */
export const tidySpaces = (text: string): string => text.replace(/[\s\u00a0]+/g, ' ').replace(/ ([,.:;!?)])(?=\s|$)/g, '$1').trim();

/** HTML (גם כזה שקודד פעמיים) לשורות של טקסט נקי */
export function textLines(html: string): string[] {
  let s = html;
  // סיבוב שני בשביל &lt;p&gt; ו-&amp;quot;, שנפוצים מאוד בתוך JSON-LD
  for (let i = 0; i < 2; i++) s = decodeEntities(withoutTags(s));
  return s
    .split(/[\r\n\u2028\u2029]+/)
    .map(tidySpaces)
    .filter(Boolean);
}

export const textLine = (html: string): string => textLines(html).join(' ');

export interface Tag {
  name: string;
  closing: boolean;
  attrs: string;
  start: number;
  end: number;
}

/** כל התגיות לפי הסדר. מדלג על הערות ועל תוכן של script ו-style */
export function* tags(html: string): Generator<Tag> {
  const NAME = /<(\/?)([a-z][\w:-]*)/iy;
  let i = 0;
  while ((i = html.indexOf('<', i)) !== -1) {
    if (html.startsWith('<!--', i)) {
      const end = html.indexOf('-->', i + 4);
      if (end === -1) return;
      i = end + 3;
      continue;
    }
    NAME.lastIndex = i;
    const m = NAME.exec(html);
    if (!m) {
      i++;
      continue;
    }
    const attrsAt = i + m[0].length;
    let j = attrsAt;
    let quote = '';
    let afterEquals = false;
    for (; j < html.length; j++) {
      const c = html[j];
      if (quote) {
        if (c === quote) quote = '';
      } else if (c === '>') break;
      else if (afterEquals && (c === '"' || c === "'")) quote = c;
      if (c === '=') afterEquals = true;
      else if (c > ' ') afterEquals = false;
    }
    if (j >= html.length) return;
    const tag: Tag = { name: m[2].toLowerCase(), closing: m[1] === '/', attrs: html.slice(attrsAt, j), start: i, end: j + 1 };
    yield tag;
    i = tag.end;
    if (!tag.closing && (tag.name === 'script' || tag.name === 'style')) {
      const close = new RegExp(`</${tag.name}`, 'gi');
      close.lastIndex = i;
      const found = close.exec(html);
      if (!found) return;
      i = found.index;
    }
  }
}

export function attr(attrs: string, name: string): string | null {
  const m = attrs.match(new RegExp(`(?:^|[\\s"'])${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i'));
  return m ? decodeEntities(m[1] ?? m[2] ?? m[3]) : null;
}

/** תוכן של <meta property="og:title"> ודומיו. הראשון שנמצא מנצח */
export function metaContent(html: string): (key: string) => string {
  const found = new Map<string, string>();
  for (const [tag] of upToLastTag(html).matchAll(/<meta\b[^>]*>/gi)) {
    const key = (attr(tag, 'property') ?? attr(tag, 'name'))?.toLowerCase();
    const content = key && attr(tag, 'content');
    if (key && content && !found.has(key)) found.set(key, content);
  }
  return (key) => found.get(key) ?? '';
}

/** מפענח את הדף לפי הקידוד שהוא מצהיר עליו. אתרים ישראליים ותיקים עדיין כתובים ב-windows-1255 */
export function decodeHtml(bytes: Uint8Array, contentType: string): string {
  const head = new TextDecoder('windows-1252').decode(bytes.subarray(0, 4096));
  const declared = (contentType.match(/charset\s*=\s*["']?([\w-]+)/i) ?? head.match(/<meta[^>]+charset\s*=\s*["']?([\w-]+)/i))?.[1];
  if (declared) {
    try {
      return new TextDecoder(declared).decode(bytes);
    } catch {
      /* שם קידוד לא מוכר: ממשיכים לניחוש */
    }
  }
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1255').decode(bytes);
  }
}
