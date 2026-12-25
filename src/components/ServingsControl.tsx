import { forServings } from '../lib/portions';
import { formatQuantity } from '../lib/scale';
import type { Recipe } from '../types';
import Icon from './Icon';
import Words from './Words';

/**
 * כמה מנות? פלוס ומינוס, או חצי וכפול בלחיצה. הכמויות של המצרכים מתעדכנות מיד.
 * כשלא כתוב במתכון כמה מנות יוצאות אין מה לספור, ונשארים חצי וכפול.
 */
export default function ServingsControl({ recipe, value, onChange }: { recipe: Pick<Recipe, 'servings' | 'servingsGuessed'>; value: number; onChange: (n: number) => void }) {
  const { servings: base, servingsGuessed: unknown } = recipe;
  const less = value > 1 ? Math.ceil(value) - 1 : value;
  const presets = [
    { label: 'חצי', servings: base / 2 },
    { label: 'כמו במתכון', servings: base },
    { label: 'כפול', servings: base * 2 },
  ];
  const times = value / base;
  const changed = unknown ? `הכמויות כאן ${times === 2 ? 'כפולות' : times === 0.5 ? 'הן חצי' : `הן פי ${formatQuantity(times)}`} ממה שכתוב במתכון.` : `הכמויות כאן ${forServings(value)}. במתכון כתוב ${formatQuantity(base)}.`;
  return (
    <div className="servings no-print">
      {!unknown && (
        <div className="servings-row">
          <button className="round-btn" onClick={() => onChange(less)} disabled={value <= 1} aria-label="פחות מנות">
            <Icon name="minus" size={28} />
          </button>
          <div className="servings-value" role="status">
            <strong>
              <Words>{formatQuantity(value)}</Words>
            </strong> {value <= 1 ? 'מנה' : 'מנות'}
          </div>
          <button className="round-btn" onClick={() => onChange(Math.floor(value) + 1)} disabled={value >= 200} aria-label="יותר מנות">
            <Icon name="plus" size={28} />
          </button>
        </div>
      )}
      <div className="servings-presets" role="group" aria-label="חצי או כפול">
        {presets.map((p) => (
          <button key={p.label} className="chip" aria-pressed={value === p.servings} onClick={() => onChange(p.servings)}>
            {p.label}
          </button>
        ))}
      </div>
      {(value !== base || unknown) && (
        <p className="hint center">
          <Words>{value !== base ? changed : 'לא כתוב כמה מנות יוצאות. אפשר להוסיף בעריכה.'}</Words>
        </p>
      )}
    </div>
  );
}
