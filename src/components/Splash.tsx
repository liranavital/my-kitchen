import { useEffect, useState } from 'react';
import Bloom from './Bloom';
import { PROFILE } from '../data/profile';

/** פתיחה קצרה (מהפעם השנייה והלאה): פרח נפתח, שם האפליקציה – ופנימה */
export default function Splash({ onDone, ready }: { onDone: () => void; ready: boolean }) {
  const [leaving, setLeaving] = useState(false);
  const [minTimePassed, setMinTimePassed] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setMinTimePassed(true), 1500);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (minTimePassed && ready) setLeaving(true);
  }, [minTimePassed, ready]);

  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(onDone, 450);
    return () => window.clearTimeout(t);
  }, [leaving, onDone]);

  return (
    <div className={`splash ${leaving ? 'leaving' : ''}`} onClick={() => ready && setLeaving(true)} role="presentation">
      <div className="splash-inner">
        <Bloom size={112} bud className="splash-bloom" />
        <h1 className="splash-title">{PROFILE.appTitle}</h1>
        <p className="splash-dedication">כל הטעמים, הריחות והמתכונים האהובים במקום אחד</p>
      </div>
    </div>
  );
}
