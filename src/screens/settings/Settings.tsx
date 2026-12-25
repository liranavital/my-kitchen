import { useEffect, useRef, useState } from 'react';
import type { Recipe } from '../../types';
import { buildBackup, downloadBackup, parseBackup } from '../../lib/storage';
import { canPromptInstall, isIOS, isStandalone, onInstallChange, promptInstall } from '../../lib/install';
import BackHeader from '../../components/BackHeader';
import './settings.css';
import Bloom from '../../components/Bloom';
import { PROFILE } from '../../data/profile';
import { applyTextSize, getTextSize, TEXT_SIZES, type TextSize } from '../../lib/prefs';
import { useToast } from '../../components/Toast';

export default function Settings({ recipes, onImport, onReplayWelcome }: { recipes: Recipe[]; onImport: (list: Recipe[]) => Promise<void>; onReplayWelcome: () => void }) {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [installable, setInstallable] = useState(canPromptInstall());
  useEffect(() => {
    const off = onInstallChange(() => setInstallable(canPromptInstall()));
    return () => {
      off();
    };
  }, []);

  const favorites = recipes.filter((r) => r.favorite).length;
  const cookedTotal = recipes.reduce((n, r) => n + (r.cookedCount ?? 0), 0);
  const [textSize, setTextSize] = useState<TextSize>(getTextSize());
  const standalone = isStandalone();

  const shareBackupFile = async () => {
    const file = new File([JSON.stringify(buildBackup(recipes), null, 2)], `my-kitchen-backup-${new Date().toISOString().slice(0, 10)}.json`, {
      type: 'application/json',
    });
    try {
      await navigator.share({ files: [file], title: 'גיבוי – המטבח של אמא' });
    } catch {
      /* בוטל */
    }
  };
  const canShareFiles =
    typeof navigator !== 'undefined' &&
    !!navigator.canShare &&
    navigator.canShare({ files: [new File(['{}'], 'x.json', { type: 'application/json' })] });

  const importFile = async (file?: File) => {
    if (!file) return;
    try {
      const list = parseBackup(await file.text());
      if (list.length === 0) throw new Error('לא נמצאו מתכונים בקובץ');
      if (!window.confirm(`לשחזר ${list.length} מתכונים מהגיבוי? מתכונים קיימים עם אותו מזהה יוחלפו.`)) return;
      await onImport(list);
      toast(`שוחזרו ${list.length} מתכונים ✓`);
    } catch (e) {
      toast(e instanceof SyntaxError ? 'הקובץ לא תקין 😕' : (e as Error).message);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="book-page page">
      <BackHeader title="הגדרות" />

      <section className="book-cover" aria-label="הספר של פרח">
        <div className="book-spine" aria-hidden="true" />
        <div className="book-inner">
          <Bloom size={76} animate={false} className="book-bloom" />
          <h2>{PROFILE.appTitle}</h2>
          <p className="book-owner">הספר של {PROFILE.name}</p>
          <div className="book-rule" aria-hidden="true">
            <span />✦<span />
          </div>
          <div className="stats">
            <div>
              <strong>{recipes.length}</strong>
              <span>מתכונים</span>
            </div>
            <div>
              <strong>{favorites}</strong>
              <span>אהובים</span>
            </div>
            <div>
              <strong>{cookedTotal}</strong>
              <span>ארוחות בושלו</span>
            </div>
          </div>
        </div>
      </section>
      <button
        className="btn btn-ghost btn-block replay-welcome"
        onClick={() => {
          onReplayWelcome();
        }}
      >
        🌸 לצפות שוב בקבלת הפנים
      </button>

      <section className="panel">
        <h2>🔠 גודל הטקסט</h2>
        <p className="hint">קשה לקרוא מרחוק? אפשר להגדיל את כל הטקסט באפליקציה.</p>
        <div className="segmented" role="radiogroup" aria-label="גודל טקסט">
          {TEXT_SIZES.map((t, i) => (
            <button
              key={t.id}
              role="radio"
              aria-checked={textSize === t.id}
              className={textSize === t.id ? 'active' : ''}
              style={{ fontSize: `${1 + i * 0.15}rem` }}
              onClick={() => {
                applyTextSize(t.id);
                setTextSize(t.id);
              }}
            >
              א {t.label}
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>💾 גיבוי ושחזור</h2>
        <p className="hint">כל המתכונים שמורים בטלפון ועובדים גם בלי אינטרנט. כדאי לשמור גיבוי מדי פעם – למקרה שמחליפים טלפון.</p>
        <button className="btn btn-primary btn-block" onClick={() => downloadBackup(recipes)}>
          ⬇️ ייצוא / גיבוי ספר המתכונים
        </button>
        {canShareFiles && (
          <button className="btn btn-ghost btn-block" onClick={shareBackupFile}>
            📤 שליחת הגיבוי (WhatsApp, מייל, דרייב)
          </button>
        )}
        <button className="btn btn-ghost btn-block" onClick={() => fileRef.current?.click()}>
          ⬆️ שחזור מקובץ גיבוי
        </button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => importFile(e.target.files?.[0])} />
      </section>

      {!standalone && (
        <section className="panel">
          <h2>📱 התקנה על מסך הבית</h2>
          {installable ? (
            <button
              className="btn btn-gold btn-block"
              onClick={async () => {
                if (await promptInstall()) toast('הותקן! מחפשים את הסיר על מסך הבית 🍲');
              }}
            >
              ＋ הוספה למסך הבית
            </button>
          ) : isIOS() ? (
            <ol className="install-steps">
              <li>
                לוחצים על כפתור השיתוף <strong>⎋</strong> בתחתית ספארי
              </li>
              <li>
                בוחרים <strong>"הוסף למסך הבית"</strong>
              </li>
              <li>
                לוחצים <strong>"הוסף"</strong> – וזהו!
              </li>
            </ol>
          ) : (
            <ol className="install-steps">
              <li>פותחים את תפריט הדפדפן ⋮</li>
              <li>
                בוחרים <strong>"הוספה למסך הבית"</strong> או <strong>"התקנת אפליקציה"</strong>
              </li>
            </ol>
          )}
        </section>
      )}

      <p className="footer-love">נבנה באהבה, בשבילך אמא ❤️</p>
    </div>
  );
}
