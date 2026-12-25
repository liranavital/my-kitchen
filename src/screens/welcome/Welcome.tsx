import { useEffect } from 'react';
import Bloom from '../../components/Bloom';
import { PROFILE } from '../../data/profile';
import { categoryArt } from '../../lib/art';
import { petalRain } from '../../lib/celebrate';
import TextSizeChoice from '../settings/TextSizeChoice';
import './welcome.css';

const WELCOME_KEY = 'mk:welcomed';
export const hasWelcomed = () => !!localStorage.getItem(WELCOME_KEY);

/** קבלת הפנים: מסך אחד, פעם אחת. אפשר לראות אותו שוב מההגדרות */
export default function Welcome({ onDone }: { onDone: () => void }) {
  // בסוגריים: בדפדפנים חדשים scrollTo מחזיר Promise, ו-useEffect היה מנסה להפעיל אותו כניקוי
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const enter = () => {
    localStorage.setItem(WELCOME_KEY, '1');
    window.scrollTo(0, 0);
    onDone();
    petalRain({ count: 18 });
  };
  return (
    <main className="welcome">
      <div className="welcome-wall">
        <Bunting />
        <div className="welcome-scene" aria-hidden="true">
          <img src={categoryArt('soups')} alt="" />
          <Flowers />
          <img src={categoryArt('desserts')} alt="" />
        </div>
      </div>
      <div className="kitchen-shelf" />
      <div className="gingham scallops" />
      <div className="welcome-text">
        <h1>שלום, {PROFILE.name}</h1>
        <p>זה הספר שלך. כל המתכונים שאת אוהבת, במקום אחד.</p>
        <TextSizeChoice title="באיזה גודל נוח לך לקרוא?" />
        <button className="btn btn-primary btn-xl" onClick={enter}>
          לספר המתכונים
        </button>
      </div>
    </main>
  );
}

/** שרשרת דגלונים מבד של מפות מטבח, תלויה על הקיר */
function Bunting() {
  const flags = [18, 66, 114, 162, 210, 258, 306, 354];
  /** גובה החבל בכל נקודה: הוא צונח קצת באמצע */
  const y = (x: number) => 8 + 22 * (1 - ((x - 195) / 195) ** 2);
  return (
    <svg className="welcome-bunting" viewBox="0 0 390 78" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <defs>
        <pattern id="wb-check" width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill="#fffaf1" />
          <rect width="5" height="10" fill="#be4228" opacity="0.42" />
          <rect width="10" height="5" fill="#be4228" opacity="0.42" />
        </pattern>
      </defs>
      <path d="M0 8Q195 52 390 8" fill="none" stroke="#a87443" strokeWidth="2" />
      {flags.map((x, i) => (
        <path key={x} d={`M${x} ${y(x)}L${x + 36} ${y(x + 36)}L${x + 18} ${y(x + 18) + 38}Z`} fill={['url(#wb-check)', '#e0a83c', '#b5452a', '#7f8f4a'][i % 4]} stroke="#fff" strokeOpacity="0.5" strokeWidth="1.5" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

/** כד עם שלושה פרחים, על שם פרח */
function Flowers() {
  return (
    <div className="welcome-flowers">
      <svg viewBox="0 0 160 200">
        <g fill="none" stroke="#6d8038" strokeWidth="5" strokeLinecap="round">
          <path d="M80 140V62" />
          <path d="M72 140C66 116 50 108 34 96" />
          <path d="M88 140c6-22 20-32 36-40" />
        </g>
        <g fill="#7f8f4a">
          <path d="M80 112c-16-2-26-11-29-26 16 1 27 11 29 26Z" />
          <path d="M81 122c14-3 23-12 25-26-15 2-24 12-25 26Z" />
        </g>
        <path d="M50 128h60c-3 9-4 13 2 24 9 16 4 46-14 46H62c-18 0-23-30-14-46 6-11 5-15 2-24Z" fill="#fff8ec" />
        <path d="M44 163h72c1 6 1 12-1 18H45c-2-6-2-12-1-18Z" fill="#c05236" />
        <path d="M50 128h60l-2 7H52Z" fill="#ead8bc" />
        <path d="M58 142c-4 12-7 34 1 50" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.65" />
      </svg>
      <Bloom size={92} className="flower-side flower-right" />
      <Bloom size={84} className="flower-side flower-left" />
      <Bloom size={136} className="flower-main" />
    </div>
  );
}
