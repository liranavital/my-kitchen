/**
 * שיתוף מתכון כקישור: כל המתכון (בלי תמונה) דחוס בתוך הקישור עצמו.
 * מי שמקבל ב-WhatsApp לוחץ – והמתכון נכנס לספר שלו. בלי שרת ובלי הרשמה.
 */
import type { Recipe } from '../types';

type SharedRecipe = Pick<Recipe, 'id' | 'title' | 'category' | 'prepMinutes' | 'cookMinutes' | 'servings' | 'ingredients' | 'steps' | 'secretNotes' | 'from' | 'story' | 'emoji' | 'occasions'>;

const toB64Url = (bytes: Uint8Array) => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64Url = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

export async function encodeRecipe(r: Recipe): Promise<string> {
  const shared: SharedRecipe = {
    id: r.id,
    title: r.title,
    category: r.category,
    prepMinutes: r.prepMinutes,
    cookMinutes: r.cookMinutes,
    servings: r.servings,
    ingredients: r.ingredients,
    steps: r.steps,
    secretNotes: r.secretNotes,
    from: r.from,
    story: r.story,
    emoji: r.emoji,
    occasions: r.occasions,
  };
  const json = new TextEncoder().encode(JSON.stringify(shared));
  return toB64Url(await pipe(json, new CompressionStream('deflate-raw')));
}

export async function decodeRecipe(data: string): Promise<SharedRecipe> {
  const json = new TextDecoder().decode(await pipe(fromB64Url(data), new DecompressionStream('deflate-raw')));
  const r = JSON.parse(json) as SharedRecipe;
  if (!r || typeof r.title !== 'string' || !Array.isArray(r.ingredients) || !Array.isArray(r.steps)) throw new Error('bad recipe');
  return r;
}

export async function shareLink(r: Recipe, origin = location.origin): Promise<string> {
  return `${origin}/#/import/${await encodeRecipe(r)}`;
}

export const canShareLink = () => typeof CompressionStream !== 'undefined';
