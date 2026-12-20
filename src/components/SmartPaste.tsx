import { useState } from 'react';
import { parseRecipeText, type ParsedRecipeText } from '../lib/smartPaste';

const EXAMPLE = `עוגיות של סבתא 🍪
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
  const preview = text.trim() ? parseRecipeText(text) : null;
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
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="bottom-sheet tall" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="הדבקה חכמה">
        <h2>✨ הדבקה חכמה</h2>
        <p className="hint">מעתיקים מתכון מ-WhatsApp, מאתר או מהפתקים – ומדביקים כאן. אני אפריד לבד בין המצרכים לשלבים.</p>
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
      </div>
    </div>
  );
}
