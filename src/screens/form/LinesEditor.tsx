import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Icon from '../../components/Icon';
import { isHeaderLine } from '../../lib/scale';
import { useToast } from '../../components/Toast';
import { insertAfter, moveLine, newLine, putBack, removeLine, replaceLine, splitPasted, type Line } from './lines';

interface Props {
  lines: Line[];
  onChange: (lines: Line[]) => void;
  /** השם של שורה אחת, לקורא מסך ולכפתור: "מצרך", "שלב" */
  item: string;
  placeholder: string;
  addLabel: string;
  numbered?: boolean;
}

/** שורה לכל מצרך או שלב. Enter עובר לשורה חדשה, והדבקה של רשימה שלמה מתפצלת לבד לשורות */
export default function LinesEditor({ lines, onChange, item, placeholder, addLabel, numbered = false }: Props) {
  const fields = useRef(new Map<number, HTMLTextAreaElement>());
  const toast = useToast();
  const [ordering, setOrdering] = useState(false);
  const latest = useRef({ lines, onChange });
  latest.current = { lines, onChange };

  // הפוקוס חייב לעבור באותה לחיצה, אחרת המקלדת של האייפון נסגרת
  const change = (next: Line[], focusId?: number) => {
    flushSync(() => onChange(next));
    if (focusId !== undefined) fields.current.get(focusId)?.focus();
  };
  const add = (afterId: number | null, text = '') => {
    const line = newLine(text);
    change(insertAfter(lines, afterId, line), line.id);
  };

  const remove = (line: Line, index: number) => {
    onChange(removeLine(lines, line.id));
    if (!line.text.trim()) return;
    const name = line.text.length > 30 ? `${line.text.slice(0, 30)}…` : line.text;
    toast(`"${name}" יצא מהמתכון`, { label: 'להחזיר', passing: true, onClick: () => latest.current.onChange(putBack(latest.current.lines, line, index)) });
  };

  const canOrder = lines.filter((l) => l.text.trim()).length > 1;
  let number = 0;
  return (
    <div className="lines">
      <ul>
        {lines.map((line, i) => {
          const header = isHeaderLine(line.text);
          if (!header) number++;
          return (
            <li key={line.id} className={header ? 'line line-header' : 'line'}>
              <div className="line-row">
                {numbered && (
                  <span className="step-num" aria-hidden="true">
                    {header ? '' : number}
                  </span>
                )}
                <GrowingField
                  ref={(el) => void (el ? fields.current.set(line.id, el) : fields.current.delete(line.id))}
                  aria-label={`${item} ${i + 1}`}
                  value={line.text}
                  placeholder={i === 0 ? placeholder : undefined}
                  onChange={(e) => {
                    const { value } = e.target;
                    // מקלדות מסוימות לא שולחות Enter אלא ירידת שורה, וככה גם מגיע טקסט שהודבק
                    if (!value.includes('\n')) return onChange(replaceLine(lines, line.id, [value]));
                    const parts = splitPasted(value);
                    if (parts.length <= 1) {
                      const kept = replaceLine(lines, line.id, [parts[0] ?? '']);
                      const next = newLine();
                      return parts.length ? change(insertAfter(kept, line.id, next), next.id) : onChange(kept);
                    }
                    const split = replaceLine(lines, line.id, parts);
                    change(split, split[i + parts.length - 1].id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      if (line.text.trim()) add(line.id);
                    } else if (e.key === 'Backspace' && !line.text && lines.length > 1) {
                      e.preventDefault();
                      change(removeLine(lines, line.id), lines[Math.max(0, i - 1)].id);
                    }
                  }}
                />
                {(line.text || lines.length > 1) && (
                  <button type="button" className="line-remove" aria-label={`להסיר: ${line.text || `${item} ${i + 1}`}`} onClick={() => remove(line, i)}>
                    <Icon name="close" size={20} />
                  </button>
                )}
              </div>
              {ordering && canOrder && line.text && (
                <div className="line-tools">
                  <button type="button" className="chip" disabled={i === 0} onClick={() => onChange(moveLine(lines, line.id, -1))}>
                    <Icon name="up" size={18} /> למעלה
                  </button>
                  <button type="button" className="chip line-down" disabled={i === lines.length - 1} onClick={() => onChange(moveLine(lines, line.id, 1))}>
                    <Icon name="up" size={18} /> למטה
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <button type="button" className="btn btn-ghost lines-add" onClick={() => add(null)}>
        <Icon name="plus" /> {addLabel}
      </button>
      <div className="lines-more">
        {!numbered && (
          <button type="button" className="link-btn" onClick={() => add(null, 'לרוטב:')}>
            להוסיף כותרת, כמו "לבצק" או "לרוטב"
          </button>
        )}
        {canOrder && (
          <button type="button" className="link-btn" aria-pressed={ordering} onClick={() => setOrdering(!ordering)}>
            {ordering ? 'סיימתי לסדר' : 'לשנות את הסדר'}
          </button>
        )}
      </div>
    </div>
  );
}

/** שדה שגדל עם הטקסט, כדי שמצרך ארוך ייראה כולו */
function GrowingField({ ref, ...props }: React.ComponentProps<'textarea'>) {
  const own = useRef<HTMLTextAreaElement | null>(null);
  useLayoutEffect(() => {
    const el = own.current!;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [props.value]);
  return (
    <textarea
      {...props}
      ref={(el) => {
        own.current = el;
        if (typeof ref === 'function') ref(el);
      }}
      rows={1}
      enterKeyHint="next"
      className="input"
    />
  );
}
