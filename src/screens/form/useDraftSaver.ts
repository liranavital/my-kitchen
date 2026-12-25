import { useEffect, useRef } from 'react';
import type { RecipeDraft } from '../../types';
import { saveDraft } from '../../lib/drafts';

const DELAY = 500;

/**
 * שומר את מה שכתוב בטופס מעצמו: חצי שנייה אחרי ההקלדה האחרונה, וגם ביציאה מהמסך או מהאפליקציה.
 * stop() נקרא כשהמתכון נשמר בספר, כדי שהמתכון לא יישאר גם ברשימת "מתכונים שהתחלת".
 */
export function useDraftSaver(id: string, draft: RecipeDraft, recipeId?: string) {
  const state = useRef({ draft, saved: draft, stopped: false });
  state.current.draft = draft;

  const flush = useRef(async () => {
    const s = state.current;
    if (s.stopped || s.draft === s.saved) return;
    s.saved = s.draft;
    try {
      await saveDraft(id, s.draft, recipeId);
    } catch {
      // הטקסט עדיין בטופס. ננסה שוב בשינוי הבא
      s.saved = {};
    }
  });

  useEffect(() => {
    const t = window.setTimeout(() => flush.current(), DELAY);
    return () => window.clearTimeout(t);
  }, [draft]);

  useEffect(() => {
    const now = () => flush.current();
    const onHide = () => document.visibilityState === 'hidden' && now();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', now);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', now);
      now();
    };
  }, []);

  return { flush: flush.current, stop: () => (state.current.stopped = true), resume: () => (state.current.stopped = false) };
}
