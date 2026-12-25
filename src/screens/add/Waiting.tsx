import { useEffect, useState, type ReactNode } from 'react';

/** סיר מהביל בזמן שמחכים, ומילה מרגיעה אם זה לוקח זמן */
export default function Waiting({ title, slow, children }: { title: string; slow: string; children?: ReactNode }) {
  const [long, setLong] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLong(true), 7000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="waiting">
      <svg viewBox="0 0 120 104" aria-hidden="true">
        <g className="waiting-steam" fill="none" stroke="var(--field-border)" strokeWidth="4" strokeLinecap="round">
          <path d="M44 36c-6-8 6-12 0-21" />
          <path d="M60 34c-6-8 6-12 0-21" />
          <path d="M76 36c-6-8 6-12 0-21" />
        </g>
        <g className="waiting-lid">
          <circle cx="60" cy="44" r="5" fill="var(--wood-dark)" />
          <path d="M28 56a32 9 0 0 1 64 0Z" fill="var(--accent)" />
        </g>
        <path d="M22 58h76v24a16 16 0 0 1-16 16H38a16 16 0 0 1-16-16Z" fill="var(--accent)" />
        <path d="M22 58h76v7H22Z" fill="var(--accent-edge)" />
        <path d="M21 68h-9M99 68h9" stroke="var(--accent-edge)" strokeWidth="7" strokeLinecap="round" />
      </svg>
      <div role="status">
        <p className="waiting-title">{title}</p>
        {long && <p className="hint">{slow}</p>}
      </div>
      {children}
    </div>
  );
}
