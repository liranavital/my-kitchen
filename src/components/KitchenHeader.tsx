import type { ReactNode } from 'react';

/**
 * ראש המסכים הראשיים: קיר המטבח, מדף עץ ומפה משובצת. אותו מבנה בכל המסכים,
 * ורק החפץ שעומד על המדף מתחלף. children = מה שמתחת לכותרת (למשל כפתור).
 */
export default function KitchenHeader({ title, sub, scene, children }: { title: ReactNode; sub?: ReactNode; scene: ReactNode; children?: ReactNode }) {
  return (
    <header className="kitchen-head">
      <div className="kitchen-wall">
        <div className="kitchen-text">
          <h1>{title}</h1>
          {sub && <p className="kitchen-sub">{sub}</p>}
          {children}
        </div>
        <div className="kitchen-scene" aria-hidden="true">
          {scene}
        </div>
      </div>
      <div className="kitchen-shelf" />
      <div className="gingham scallops" />
    </header>
  );
}
