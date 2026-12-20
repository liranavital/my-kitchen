import { formatQuantity } from '../lib/scale';

/** שינוי כמות מנות: ½ / ×1 / ×2 / ×3 וגם +/- מנה */
export default function ServingsControl({
  base,
  value,
  onChange,
}: {
  base: number;
  value: number;
  onChange: (n: number) => void;
}) {
  const factor = base > 0 ? value / base : 1;
  const presets = [0.5, 1, 2, 3];
  const step = (dir: 1 | -1) => {
    const next = value + dir;
    if (next >= 1 && next <= 200) onChange(next);
    else if (dir === -1 && value > 0.5) onChange(Math.max(0.5, value / 2));
  };
  return (
    <div className="servings no-print">
      <div className="servings-row">
        <button className="round-btn" onClick={() => step(-1)} aria-label="פחות מנות">
          −
        </button>
        <div className="servings-value" aria-live="polite">
          <strong>{formatQuantity(value)}</strong>
          <span>מנות</span>
        </div>
        <button className="round-btn" onClick={() => step(1)} aria-label="יותר מנות">
          +
        </button>
      </div>
      <div className="servings-presets" role="group" aria-label="הכפלה מהירה">
        {presets.map((p) => (
          <button
            key={p}
            className={`preset ${Math.abs(factor - p) < 0.001 ? 'active' : ''}`}
            onClick={() => onChange(base * p)}
          >
            {p === 0.5 ? 'חצי' : p === 1 ? 'רגיל' : <bdi dir="ltr">×{p}</bdi>}
          </button>
        ))}
      </div>
    </div>
  );
}
