import type { ReactNode } from 'react';
import './how-to.css';

/** הסבר קצר בצעדים ממוספרים. done = כמה צעדים כבר נעשו. צעד יכול להיות כפתור */
export default function HowTo({ steps, done = 0 }: { steps: ReactNode[]; done?: number }) {
  return (
    <ol className="how-to">
      {steps.map((step, i) => (
        <li key={i} className={i < done ? 'done' : undefined}>
          <div>{step}</div>
        </li>
      ))}
    </ol>
  );
}
