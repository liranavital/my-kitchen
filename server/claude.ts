/** משותף לשתי הפניות ל-Claude: צילום של מתכון (scanRecipe.ts) ודף שהקוד לא בטוח בו (pageWithClaude.ts) */
import type * as z from 'zod/v4';

interface Reply {
  stop_reason: string | null;
  content: readonly { type: string }[];
}

/**
 * התשובה, במבנה שביקשנו. 'refused': המודל סירב. null: היא נקטעה או יצאה במבנה אחר.
 * סיבת העצירה נבדקת לפני הטקסט, כי גם תשובה שנקטעה באמצע מגיעה עם 200, ומתכון חלקי גרוע מ"לא הצלחתי".
 */
export function answerIn<T>(schema: z.ZodType<T>, reply: Reply): T | 'refused' | null {
  if (reply.stop_reason === 'refusal') return 'refused';
  if (reply.stop_reason !== 'end_turn') return null;
  const text = reply.content.map((block) => ('text' in block && block.type === 'text' ? String(block.text) : '')).join('');
  try {
    return schema.safeParse(JSON.parse(text)).data ?? null;
  } catch {
    return null;
  }
}
