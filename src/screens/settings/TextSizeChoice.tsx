import { useState } from 'react';
import { chooseTextSize, getTextSize, scaleOf, TEXT_SIZES } from '../../lib/prefs';
import './text-size.css';

/** בחירת גודל האותיות. כל אפשרות מוצגת בגודל האמיתי שלה, והבחירה משנה מיד את כל המסך */
export default function TextSizeChoice({ title }: { title: string }) {
  const [current, setCurrent] = useState(getTextSize);
  return (
    <fieldset className="text-size">
      <legend>
        <h2>{title}</h2>
      </legend>
      <div className="text-size-options">
        {TEXT_SIZES.map(({ id, label, scale }) => (
          <label key={id} className="text-size-option">
            <input
              type="radio"
              name="text-size"
              className="sr-only"
              checked={current === id}
              onChange={() => {
                chooseTextSize(id);
                setCurrent(id);
              }}
            />
            {/* rem כבר מוגדל לפי הבחירה הנוכחית, ולכן מחלקים בה כדי שהדוגמה לא תזוז */}
            <span className="text-size-sample" aria-hidden="true" style={{ fontSize: `${(1.375 * scale) / scaleOf(current)}rem` }}>
              אבג
            </span>
            <span className="text-size-label">{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
