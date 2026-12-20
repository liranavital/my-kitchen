import { useEffect, useMemo, useState } from 'react';
import type { Recipe } from '../types';
import { matchPantry, pantryVocabulary } from '../lib/pantry';
import { navigate } from '../hooks/useHashRoute';
import PageHeader from './PageHeader';
import { RecipeImage } from './RecipeCard';
import { useToast } from './Toast';

const KEY = 'mk:fridge';

/** "מה יש לי במקרר?" – מסמנים מה יש, ומקבלים מה אפשר לבשל ומה חסר */
export default function Fridge({ recipes, onAddMissing }: { recipes: Recipe[]; onAddMissing: (lines: string[], title: string) => void }) {
  const toast = useToast();
  const vocab = useMemo(() => pantryVocabulary(recipes), [recipes]);
  const [have, setHave] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [showAll, setShowAll] = useState(false);
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(have)), [have]);

  const matches = useMemo(() => matchPantry(recipes, have), [recipes, have]);
  const visible = showAll ? vocab : vocab.slice(0, 18);
  const toggle = (key: string) => setHave((h) => (h.includes(key) ? h.filter((k) => k !== key) : [...h, key]));

  return (
    <div className="fridge-page page">
      <PageHeader title="מה יש לי במקרר?" eyebrow="מסמנים מה יש בבית – ואני אגיד מה אפשר לבשל" />

      <section className="panel flat">
        <div className="shelf-head">
          <h2>יש לי… {have.length > 0 && <span className="count-pill">{have.length}</span>}</h2>
          {have.length > 0 && (
            <button className="link-btn" onClick={() => setHave([])}>
              ניקוי
            </button>
          )}
        </div>
        <div className="pantry-chips">
          {visible.map((v) => {
            const on = have.includes(v.key);
            return (
              <button key={v.key} className={`pantry-chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => toggle(v.key)}>
                {on && '✓ '}
                {v.label}
              </button>
            );
          })}
        </div>
        {vocab.length > 18 && (
          <button className="link-btn" onClick={() => setShowAll(!showAll)}>
            {showAll ? 'פחות' : `עוד ${vocab.length - 18} מצרכים`}
          </button>
        )}
        <p className="hint small">מלח, פלפל, שמן, סוכר, קמח ומים – אני מניחה שיש בבית.</p>
      </section>

      {have.length === 0 ? (
        <div className="empty">
          <div className="empty-emoji">🧊</div>
          <p>מסמנים כמה דברים שיש במקרר, ואני אמצא מתכונים מהספר.</p>
        </div>
      ) : matches.length === 0 ? (
        <div className="empty">
          <div className="empty-emoji">🤔</div>
          <p>לא מצאתי מתכון עם מה שסימנת. אולי עוד משהו?</p>
        </div>
      ) : (
        <section className="shelf">
          <div className="shelf-head">
            <h2>אפשר לבשל</h2>
          </div>
          <ul className="match-list">
            {matches.map((m) => {
              const pct = Math.round(m.score * 100);
              const missingLines = m.recipe.ingredients.filter((l) => m.missing.some((name) => l.includes(name)));
              return (
                <li key={m.recipe.id} className="match">
                  <button className="match-main" onClick={() => navigate(`/recipe/${encodeURIComponent(m.recipe.id)}`)}>
                    <RecipeImage recipe={m.recipe} className="match-img" />
                    <span className="match-text">
                      <strong>{m.recipe.title}</strong>
                      {m.missing.length === 0 ? <span className="ok">✓ יש הכל!</span> : <span className="missing">חסר: {m.missing.join(', ')}</span>}
                    </span>
                    <span className="ring" style={{ ['--p' as string]: `${pct}` }} aria-label={`${pct}% מהמצרכים`}>
                      <span>{pct}%</span>
                    </span>
                  </button>
                  {m.missing.length > 0 && (
                    <button
                      className="btn btn-ghost btn-sm add-missing"
                      onClick={() => {
                        onAddMissing(missingLines.length ? missingLines : m.missing, m.recipe.title);
                        toast(`החוסרים נוספו לרשימת הקניות 🛒`);
                      }}
                    >
                      🛒 החוסרים לרשימה
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
