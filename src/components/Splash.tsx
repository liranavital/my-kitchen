import { useEffect, useState } from 'react';
import Logo from './Logo';

/** מסך פתיחה חם עם ההקדשה */
export default function Splash({ onDone, ready }: { onDone: () => void; ready: boolean }) {
  const [leaving, setLeaving] = useState(false);
  const [minTimePassed, setMinTimePassed] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setMinTimePassed(true), 2400);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (minTimePassed && ready) setLeaving(true);
  }, [minTimePassed, ready]);

  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(onDone, 500);
    return () => window.clearTimeout(t);
  }, [leaving, onDone]);

  return (
    <div className={`splash ${leaving ? 'leaving' : ''}`} onClick={() => ready && setLeaving(true)} role="presentation">
      <div className="splash-inner">
        <Logo size={128} className="splash-logo" />
        <h1 className="splash-title">
          המטבח של אמא <span className="heart">❤️</span>
        </h1>
        <p className="splash-dedication">כל הטעמים, הריחות והמתכונים האהובים במקום אחד</p>
        <div className="splash-divider" aria-hidden="true">
          <span />✦<span />
        </div>
        <p className="splash-hint">נגיעה כדי להיכנס</p>
      </div>
    </div>
  );
}
