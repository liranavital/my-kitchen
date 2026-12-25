import { forServings } from '../lib/portions';
import { formatQuantity } from '../lib/scale';
import Icon from './Icon';
import Words from './Words';

/** כמה מנות? פלוס ומינוס, או חצי וכפול בלחיצה. הכמויות של המצרכים מתעדכנות מיד */
export default function ServingsControl({ base, value, onChange }: { base: number; value: number; onChange: (n: number) => void }) {
  const less = value > 1 ? Math.ceil(value) - 1 : value;
  const presets = [
    { label: 'חצי', servings: base / 2 },
    { label: 'כמו במתכון', servings: base },
    { label: 'כפול', servings: base * 2 },
  ];
  return (
    <div className="servings no-print">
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
      <div className="servings-presets" role="group" aria-label="חצי או כפול">
        {presets.map((p) => (
          <button key={p.label} className="chip" aria-pressed={value === p.servings} onClick={() => onChange(p.servings)}>
            {p.label}
          </button>
        ))}
      </div>
      {value !== base && (
        <p className="hint center">
          <Words>{`הכמויות כאן ${forServings(value)}. במתכון כתוב ${formatQuantity(base)}.`}</Words>
        </p>
      )}
    </div>
  );
}
