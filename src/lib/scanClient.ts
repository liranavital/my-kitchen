/** צד הדפדפן של סריקת מתכון: הקטנת התמונות, שליחה ל-/api/scan ותרגום שגיאות לעברית */
import type { CategoryId } from '../types';

export interface ScannedRecipe {
  readable: boolean;
  title: string;
  category: CategoryId;
  servings: number | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
  from: string | null;
  ingredients: string[];
  steps: string[];
  notes: string;
  uncertain: string[];
}

const CODE_KEY = 'mk:familyCode';
export const getFamilyCode = () => localStorage.getItem(CODE_KEY) ?? '';
export const setFamilyCode = (code: string) => localStorage.setItem(CODE_KEY, code.trim());

export const SCAN_ERRORS: Record<string, string> = {
  offline: 'הסריקה צריכה חיבור לאינטרנט 📶',
  not_configured: 'סריקת כתב יד עוד לא הופעלה באתר. צריך להוסיף מפתח Claude בהגדרות של Cloudflare (ההוראות ב-README).',
  bad_key: 'מפתח ה-Claude שהוגדר באתר לא תקין. כדאי לבדוק אותו בהגדרות של Cloudflare.',
  no_credit: 'נגמר הקרדיט בחשבון Claude שמפעיל את הסריקה. אפשר להטעין אותו ב-Console של Anthropic.',
  bad_code: 'הקוד המשפחתי לא נכון',
  too_large: 'התמונות גדולות מדי. נסו פחות תמונות.',
  bad_request: 'לא הצלחתי לקרוא את הקובץ. נסו לצלם שוב.',
  unreadable: 'לא מצאתי מתכון בתמונה 🤔 נסו לצלם קרוב יותר, באור טוב וישר מלמעלה.',
  refused: 'לא הצלחתי לסרוק את התמונה הזו. נסו תמונה אחרת.',
  busy: 'יש עומס כרגע. נסו שוב בעוד רגע.',
  failed: 'משהו השתבש בסריקה. נסו שוב.',
};

export class ScanError extends Error {
  constructor(public code: string) {
    super(SCAN_ERRORS[code] ?? SCAN_ERRORS.failed);
  }
}

/** תמונה לסריקה: מספיק גדולה כדי לקרוא כתב יד (1400px), אבל קלה לשליחה ולשרת */
export function prepareImage(file: File, maxSize = 1400, quality = 0.8): Promise<{ dataUrl: string; media_type: string; data: string }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      resolve({ dataUrl, media_type: 'image/jpeg', data: dataUrl.slice(dataUrl.indexOf(',') + 1) });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('לא הצלחתי לפתוח את התמונה'));
    };
    img.src = url;
  });
}

export async function scanImages(images: { media_type: string; data: string }[]): Promise<ScannedRecipe> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new ScanError('offline');
  let res: Response;
  try {
    res = await fetch('/api/scan', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-family-code': encodeURIComponent(getFamilyCode()) },
      body: JSON.stringify({ images }),
    });
  } catch {
    throw new ScanError('offline');
  }
  // בשרת הפיתוח המקומי (vite) אין פונקציות – מקבלים 404/405
  if (res.status === 404 || res.status === 405) throw new ScanError('not_configured');
  const data = (await res.json().catch(() => ({}))) as { recipe?: ScannedRecipe; error?: string };
  if (!res.ok || !data.recipe) throw new ScanError(data.error ?? 'failed');
  return data.recipe;
}

/** האם הסריקה הופעלה באתר (יש מפתח בשרת)? נשמר לזמן הביקור */
export async function scanStatus(): Promise<{ enabled: boolean; needsCode: boolean }> {
  const cached = sessionStorage.getItem('mk:scanStatus');
  if (cached) return JSON.parse(cached);
  try {
    const res = await fetch('/api/scan', { method: 'GET' });
    const data = res.ok ? ((await res.json()) as { enabled?: boolean; needsCode?: boolean }) : {};
    const status = { enabled: !!data.enabled, needsCode: !!data.needsCode };
    sessionStorage.setItem('mk:scanStatus', JSON.stringify(status));
    return status;
  } catch {
    return { enabled: false, needsCode: false };
  }
}
