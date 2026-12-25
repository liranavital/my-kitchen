import { useRef, useState, type ReactNode } from 'react';
import Icon from './Icon';
import { useToast } from './Toast';
import { compressImage } from '../lib/image';

/** כפתור לתמונה אמיתית. הטלפון שואל לבד: לצלם או לבחור מהתמונות */
export default function PhotoButton({ className, onPick, children }: { className: string; onPick: (image: string) => void | Promise<void>; children: ReactNode }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      await onPick(await compressImage(file));
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <>
      <button type="button" className={className} disabled={busy} onClick={() => input.current?.click()}>
        <Icon name="camera" /> {busy ? 'רגע…' : children}
      </button>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
    </>
  );
}
