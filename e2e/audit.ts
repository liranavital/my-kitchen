import type { Page } from '@playwright/test';

/**
 * בדיקות שרצות בתוך הדף על כל מה שגלוי בו. מחזירות רשימת בעיות קריאה, וריקה כשהכול תקין.
 */
export async function auditScreen(page: Page): Promise<string[]> {
  // אנימציות כניסה משנות צבעים ומיקום
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))));
  return page.evaluate(() => {
    const problems = new Set<string>();
    const describe = (el: Element) => `<${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? ` class="${el.className}"` : ''}> "${(el.textContent ?? '').trim().slice(0, 30)}"`;
    const modal = document.querySelector('[role=alertdialog]');
    const visible = (el: Element) => {
      if (!el.checkVisibility() || el.closest('[inert]') || (modal && !modal.contains(el))) return false;
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      return style.visibility !== 'hidden' && Number(style.opacity) > 0 && box.width > 1 && box.height > 1;
    };

    // 1. אין גלילה לרוחב
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth) problems.add(`גלילה לרוחב: ${root.scrollWidth} במסך של ${root.clientWidth}`);

    type Rgba = [number, number, number, number];
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const parse = (color: string): Rgba => {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    };
    const over = (top: Rgba, bottom: Rgba): Rgba => [0, 1, 2].map((i) => top[i] * top[3] + bottom[i] * (1 - top[3])).concat(1) as Rgba;
    const light = ([r, g, b]: Rgba) => {
      const [x, y, z] = [r, g, b].map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * x + 0.7152 * y + 0.0722 * z;
    };
    /** הרקע שמאחורי האלמנט, או null כשיש שם תמונה ואי אפשר לדעת */
    const background = (el: Element): Rgba | null => {
      const layers: Rgba[] = [];
      for (let e: Element | null = el; e; e = e.parentElement) {
        const style = getComputedStyle(e);
        const color = parse(style.backgroundColor);
        if (color[3] > 0) layers.push(color);
        if (color[3] === 1) break;
        if (style.backgroundImage !== 'none') return null;
      }
      return layers.reverse().reduce<Rgba>((below, layer) => over(layer, below), [255, 255, 255, 1]);
    };

    const contrast = (color: string, bg: Rgba) => {
      const [hi, lo] = [light(over(parse(color), bg)), light(bg)].sort((a, b) => b - a);
      return (hi + 0.05) / (lo + 0.05);
    };

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode.textContent?.trim();
      const el = walker.currentNode.parentElement!;
      if (!text || el.closest('script, style, svg') || !visible(el)) continue;
      const style = getComputedStyle(el);
      const size = parseFloat(style.fontSize);

      // 2. אין טקסט זעיר
      if (size < 15) problems.add(`טקסט קטן (${size.toFixed(1)}px): ${describe(el)}`);

      // 3. אין טקסט שנחתך
      if (style.overflow !== 'visible' && style.textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 2) problems.add(`טקסט חתוך: ${describe(el)}`);
      // שורות שנחתכות בכוונה (line-clamp) מסתיימות בשלוש נקודות
      if (style.overflowY === 'hidden' && style.webkitLineClamp === 'none' && el.scrollHeight > el.clientHeight + size / 2) problems.add(`טקסט חתוך למטה: ${describe(el)}`);
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      const box = range.getBoundingClientRect();
      if (style.textOverflow !== 'ellipsis' && (box.left < -1 || box.right > root.clientWidth + 1)) problems.add(`טקסט יוצא מהמסך: ${describe(el)}`);

      // 4. ניגודיות לפי WCAG AA. כפתור כבוי פטור
      if (el.closest(':disabled')) continue;
      const bg = background(el);
      if (!bg) continue;
      const ratio = contrast(style.color, bg);
      const needed = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700) ? 3 : 4.5;
      if (ratio < needed) problems.add(`ניגודיות ${ratio.toFixed(2)} (צריך ${needed}): ${describe(el)}`);
    }

    for (const el of document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(':is(input, textarea):placeholder-shown')) {
      const bg = visible(el) && el.placeholder && background(el);
      const ratio = bg ? contrast(getComputedStyle(el, '::placeholder').color, bg) : 21;
      if (ratio < 4.5) problems.add(`ניגודיות ${ratio.toFixed(2)} של הדוגמה בשדה: ${el.placeholder}`);
    }

    // 5. קל ללחוץ על כל דבר
    for (const el of document.querySelectorAll('button, a[href], input:not([type=file]), textarea, select, summary, label:has(input)')) {
      if (!visible(el) || el.matches('label input')) continue;
      const box = el.getBoundingClientRect();
      if (box.height < 47.5 || box.width < 44) problems.add(`קטן ללחיצה (${Math.round(box.width)}×${Math.round(box.height)}): ${describe(el)}`);
      const name = el.getAttribute('aria-label') ?? (el.textContent?.trim() || (el as HTMLInputElement).labels?.[0]?.textContent);
      if (!name) problems.add(`אין שם לקורא מסך: ${describe(el)}`);
    }

    // 6. שום דבר לא מכסה כפתור. גוללים אליו קודם, כמו שהיא תעשה
    const scrolled = scrollY;
    for (const el of [...document.querySelectorAll<HTMLElement>('button:enabled, a[href], label:has(input), summary')].slice(0, 80)) {
      if (!visible(el)) continue;
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
      const box = el.getBoundingClientRect();
      const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      // הודעה קצרה נעלמת לבד אחרי כמה שניות
      if (!top?.closest('.toast') && !(top && (el.contains(top) || top.contains(el)))) problems.add(`מכוסה: ${describe(el)} מתחת ל-${top ? describe(top) : 'קצה המסך'}`);
    }
    scrollTo({ top: scrolled, behavior: 'instant' });
    return [...problems];
  });
}
