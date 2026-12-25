import { useState } from 'react';
import { parseRecipeText, type ParsedRecipeText } from '../../lib/smartPaste';
import { importDataFromText } from '../../lib/shareLink';
import { navigate } from '../../hooks/useHashRoute';
import Sheet from '../../components/Sheet';

const EXAMPLE = `עוגיות חמאה 🍪
ל-30 עוגיות

מצרכים:
• 200 גרם חמאה
• חצי כוס סוכר
• 2 כוסות קמח

אופן ההכנה:
1. מערבבים חמאה וסוכר
2. מוסיפים קמח ולשים
3. אופים 15 דקות ב-180 מעלות`;

export default function SmartPaste({ onApply, onClose }: { onApply: (p: ParsedRecipeText) => void; onClose: () => void }) {
  const [text, setText] = useState('');
  // הודבק קישור למתכון ששלחו מהמשפחה? פותחים אותו במקום לפרק טקסט
  const importData = importDataFromText(text);
  const preview = text.trim() && !importData ? parseRecipeText(text) : null;
  const canPaste = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText;

  const pasteFromClipboard = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t) setText(t);
    } catch {
      /* אין הרשאה – אפשר להדביק ידנית */
    }
  };

  return (
    <Sheet onClose={onClose} title="הדבקה חכמה" tall>
        <h2>✨ הדבקה חכמה</h2>
        <p className="hint">מעתיקים מתכון (או קישור למתכון ששלחו לך) מ-WhatsApp, מאתר או מהפתקים – ומדביקים כאן. אני אסדר את השאר.</p>
        {canPaste && (
          <button className="btn btn-ghost btn-block" onClick={pasteFromClipboard}>
            📋 הדבקה מהלוח
          </button>
        )}
        <textarea
          className="paste-area"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={EXAMPLE}
          rows={10}
          autoFocus
        />
        {importData && (
          <div className="paste-preview import-detected">
            <div>💌 זה קישור למתכון ששלחו לך!</div>
            <button className="btn btn-primary btn-block" onClick={() => navigate(`/import/${importData}`)}>
              פתיחת המתכון
            </button>
          </div>
        )}
        {preview && (
          <div className="paste-preview">
            {preview.title && (
              <div>
                📝 שם: <strong>{preview.title}</strong>
              </div>
            )}
            <div>🧺 {preview.ingredients.length} מצרכים</div>
            <div>👣 {preview.steps.length} שלבי הכנה</div>
            {preview.servings && <div>🍽️ {preview.servings} מנות</div>}
            {preview.notes && <div>💛 נמצאו גם הערות</div>}
          </div>
        )}
        <div className="sheet-actions">
          <button className="btn btn-primary" disabled={!preview} onClick={() => preview && onApply(preview)}>
            מילוי הטופס
          </button>
          <button className="btn btn-ghost" onClick={onClose}>
            ביטול
          </button>
        </div>
    </Sheet>
  );
}
