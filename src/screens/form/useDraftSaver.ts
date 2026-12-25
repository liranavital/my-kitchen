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

  /** מחזיר אם מה שבטופס באמת שמור. sure = לכתוב גם אם לא היה שינוי, לפני שמבטיחים לה שזה מחכה */
  const flush = useRef(async (sure = false): Promise<boolean> => {
    const s = state.current;
    if (s.stopped || (s.draft === s.saved && !sure)) return true;
    s.saved = s.draft;
    try {
      await saveDraft(id, s.draft, recipeId);
      return true;
    } catch {
      // הטקסט עדיין בטופס. ננסה שוב בשינוי הבא
      s.saved = {};
      return false;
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
