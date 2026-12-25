/**
 * טיוטות: מתכון שמתחילים לכתוב נשמר מעצמו אחרי כל שינוי, כדי ששיחת טלפון או סגירה
 * של האפליקציה באמצע לא ימחקו כלום. כל דרכי ההוספה יוצרות טיוטה ופותחות אותה בטופס.
 */
import type { RecipeDraft } from '../types';
import { draftHasContent, newId } from './recipe';

export interface StoredDraft {
  id: string;
  /** קיים כשזו עריכה של מתכון שכבר בספר */
  recipeId?: string;
  draft: RecipeDraft;
  updatedAt: number;
}

const KEY = 'mk:drafts';

function readAll(): StoredDraft[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
const writeAll = (list: StoredDraft[]) => localStorage.setItem(KEY, JSON.stringify(list));

/** המזהה הקבוע של טיוטת עריכה למתכון קיים */
export const editDraftId = (recipeId: string) => `edit:${recipeId}`;

/** יוצר טיוטה ומחזיר את המזהה שלה, לפתיחה ב-navigate(`/new/${id}`) */
export async function createDraft(draft: RecipeDraft): Promise<string> {
  const id = newId();
  writeAll([...readAll(), { id, draft, updatedAt: Date.now() }]);
  return id;
}

/** שומר את מצב הטופס. טיוטה ריקה נמחקת במקום להישמר */
export async function saveDraft(id: string, draft: RecipeDraft, recipeId?: string): Promise<void> {
  const rest = readAll().filter((d) => d.id !== id);
  writeAll(draftHasContent(draft) ? [...rest, { id, recipeId, draft, updatedAt: Date.now() }] : rest);
}

export async function getDraft(id: string): Promise<StoredDraft | null> {
  return readAll().find((d) => d.id === id) ?? null;
}

/** כל הטיוטות, מהחדשה לישנה */
export async function listDrafts(): Promise<StoredDraft[]> {
  return readAll().sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function deleteDraft(id: string): Promise<void> {
  writeAll(readAll().filter((d) => d.id !== id));
}
