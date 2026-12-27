/**
 * סריקת מתכון בכתב יד: מקבל תמונות, שולח ל-Claude ומחזיר מתכון מובנה.
 * רץ בצד השרת (Cloudflare Pages Function) כדי שמפתח ה-API לא יגיע לדפדפן.
 */
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import * as z from 'zod/v4';
import { answerIn } from './claude';

export const MODEL = 'claude-opus-5-6';
export const MAX_IMAGES = 4;
/** סך כל ה-base64 – מעט מתחת למגבלת הבקשה של ה-API */
const MAX_TOTAL_BASE64 = 20 * 1024 * 1024;
/** כתב יד לוקח בערך חצי דקה. פחות ממה שהטלפון מחכה (scanClient.ts), כדי שהתשובה תגיע ממנו ולא משעון שנגמר */
const LONGEST_MS = 100_000;
const MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;
type MediaType = (typeof MEDIA_TYPES)[number];

export const ScannedRecipeSchema = z.object({
  readable: z.boolean().describe('false if the images do not contain a readable recipe'),
  title: z.string(),
  category: z.enum(['salads', 'soups', 'mains', 'sides', 'baking', 'desserts', 'holidays']),
  servings: z.number().nullable(),
  prepMinutes: z.number().nullable(),
  cookMinutes: z.number().nullable(),
  from: z.string().nullable().describe('whose recipe it is, if written on the card (e.g. "סבתא רחל")'),
  ingredients: z.array(z.string()),
  steps: z.array(z.string()),
  notes: z.string(),
  uncertain: z.array(z.string()).describe('words or lines that were hard to read'),
});
export type ScannedRecipe = z.infer<typeof ScannedRecipeSchema>;

const SYSTEM_PROMPT = `You transcribe handwritten family recipes, usually in Hebrew, from photos of recipe cards, notebook pages or scraps of paper. The result goes into a personal recipe book app, so it must be faithful to what is written.

Rules:
- Write everything in the language of the card (normally Hebrew). Do not translate.
- Keep the writer's own wording and quantities. Fix only obvious spelling slips. Do not invent ingredients, quantities, steps or times that are not on the card.
- ingredients: one ingredient per item, quantity first as written (e.g. "2 כוסות קמח", "חצי כוס סוכר"). If the card groups ingredients (e.g. "לבצק", "למילוי"), add the group name as its own item ending with a colon ("לבצק:").
- steps: one action or short paragraph per item, in order, without numbering.
- servings, prepMinutes, cookMinutes: only if written or clearly implied (e.g. "אופים 40 דקות" gives cookMinutes 40); otherwise null.
- category: pick the closest of salads, soups, mains, sides (rice, potatoes, cooked vegetables, pickles), baking (breads, pastries, savory baking), desserts (cakes, cookies, sweets), holidays (dishes tied to a holiday).
- from: the name of whose recipe it is, only if the card says so; otherwise null.
- notes: tips, warnings or side remarks on the card ("לא לפתוח את התנור!"); empty string if none.
- If a word is hard to read, give your best reading in place and also list it in uncertain. If the images contain no recipe at all, set readable to false and leave the other fields empty.
- Several images are pages of the same recipe, in order.`;

interface ScanImage {
  media_type: string;
  data: string;
}

export interface ScanEnv {
  ANTHROPIC_API_KEY?: string;
  /** מילת הקוד של המשפחה. האתר ציבורי והמפתח בתשלום, ולכן בלעדיה הצילום סגור גם כשיש מפתח */
  SCAN_CODE?: string;
}

export const scanIsOn = (env: ScanEnv): boolean => !!env.ANTHROPIC_API_KEY && !!env.SCAN_CODE?.trim();

type ScanResult =
  | { ok: true; recipe: ScannedRecipe }
  | { ok: false; status: number; error: 'not_configured' | 'bad_code' | 'bad_request' | 'too_large' | 'unreadable' | 'refused' | 'bad_key' | 'no_credit' | 'busy' | 'failed' };

/** בדיקת הקלט לפני שמוציאים כסף על קריאה ל-API */
export function validateImages(body: unknown): { images: { media_type: MediaType; data: string }[] } | { error: 'bad_request' | 'too_large' } {
  const images = (body as { images?: unknown })?.images;
  if (!Array.isArray(images) || images.length === 0 || images.length > MAX_IMAGES) return { error: 'bad_request' };
  let total = 0;
  const clean: { media_type: MediaType; data: string }[] = [];
  for (const img of images) {
    const { media_type, data } = (img ?? {}) as ScanImage;
    // בדיקה זולה (תחילה וסוף בלבד) – כדי לא לבזבז זמן מעבד על מגה-בייטים; ה-API ממילא בודק את כל התמונה
    const looksBase64 = (x: string) => /^[A-Za-z0-9+/=]*$/.test(x);
    if (
      !MEDIA_TYPES.includes(media_type as MediaType) ||
      typeof data !== 'string' ||
      data.length === 0 ||
      data.length % 4 !== 0 ||
      !looksBase64(data.slice(0, 4096)) ||
      !looksBase64(data.slice(-4096))
    ) {
      return { error: 'bad_request' };
    }
    total += data.length;
    clean.push({ media_type: media_type as MediaType, data });
  }
  if (total > MAX_TOTAL_BASE64) return { error: 'too_large' };
  return { images: clean };
}

/** השוואה בזמן קבוע, כדי שאי אפשר לנחש את הקוד לפי זמן התגובה */
function safeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

export async function scanRecipe(body: unknown, familyCode: string | null, env: ScanEnv, client?: Anthropic): Promise<ScanResult> {
  if (!scanIsOn(env)) return { ok: false, status: 503, error: 'not_configured' };
  if (!safeEqual((familyCode ?? '').trim(), env.SCAN_CODE!.trim())) return { ok: false, status: 401, error: 'bad_code' };

  const checked = validateImages(body);
  if ('error' in checked) return { ok: false, status: checked.error === 'too_large' ? 413 : 400, error: checked.error };

  const anthropic = client ?? new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  try {
    const response = await anthropic.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      // אם המודל מסרב (מסנני בטיחות) – הבקשה רצה שוב על המודל המומלץ, באותה קריאה
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: betaZodOutputFormat(ScannedRecipeSchema) },
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: [
            ...checked.images.map((img) => ({ type: 'image' as const, source: { type: 'base64' as const, media_type: img.media_type, data: img.data } })),
            { type: 'text' as const, text: 'Transcribe this recipe.' },
          ],
        },
      ],
    }, { signal: AbortSignal.timeout(LONGEST_MS) });
    const recipe = answerIn(ScannedRecipeSchema, response);
    if (recipe === 'refused') return { ok: false, status: 422, error: 'refused' };
    if (!recipe) return { ok: false, status: 502, error: 'failed' };
    if (!recipe.readable || (recipe.ingredients.length === 0 && recipe.steps.length === 0)) return { ok: false, status: 422, error: 'unreadable' };
    return { ok: true, recipe };
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) return { ok: false, status: 503, error: 'bad_key' };
    // נגמר הקרדיט או הגעה לתקרת הוצאה – הודעה ברורה במקום "עומס"
    if (err instanceof Anthropic.APIError && /credit balance|usage limit|spend limit|billing/i.test(err.message)) {
      return { ok: false, status: 402, error: 'no_credit' };
    }
    if (err instanceof Anthropic.RateLimitError) return { ok: false, status: 429, error: 'busy' };
    if (err instanceof Anthropic.BadRequestError) return { ok: false, status: 400, error: 'bad_request' };
    if (err instanceof Anthropic.InternalServerError) return { ok: false, status: 503, error: 'busy' };
    if (err instanceof Anthropic.APIError) return { ok: false, status: 502, error: 'failed' };
    throw err;
  }
}
