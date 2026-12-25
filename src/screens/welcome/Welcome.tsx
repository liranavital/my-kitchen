import { useEffect, useState } from 'react';
import Bloom from '../../components/Bloom';
import { useToast } from '../../components/Toast';
import { PROFILE } from '../../data/profile';
import type { BookApi } from '../../hooks/useRecipes';
import { categoryArt } from '../../lib/art';
import { RESTORE_BOOK } from '../../lib/backup';
import { petalRain } from '../../lib/celebrate';
import RestoreSheet from '../settings/RestoreSheet';
import TextSizeChoice from '../settings/TextSizeChoice';
import './welcome.css';

const WELCOME_KEY = 'mk:welcomed';
/** עולה כשהספר משתנה כל כך שכדאי לומר שלום שוב. 1 הייתה הגרסה הקודמת של האפליקציה */
const WELCOME = '2';
export const hasWelcomed = () => localStorage.getItem(WELCOME_KEY) === WELCOME;

/** קבלת הפנים: מסך אחד, פעם אחת. מי שכבר היו לה מתכונים צריכה לדעת מיד שהם כאן, ומי שהחליפה טלפון צריכה דרך להחזיר אותם */
export default function Welcome({ book: { recipes, merge }, onDone }: { book: Pick<BookApi, 'recipes' | 'merge'>; onDone: () => void }) {
  const toast = useToast();
  const [restoring, setRestoring] = useState(false);
  // לפי הסימון ולא לפי המתכונים: בטלפון חדש אולי כבר נכנס לספר מתכון אחד מקישור, והספר שלה עוד מחכה בעותק
  const [knewOldApp] = useState(() => localStorage.getItem(WELCOME_KEY) !== null);
  // כל עוד הספר לא נפתח לא מבטיחים כלום
  const isBack = !!recipes && knewOldApp;

  // בסוגריים: בדפדפנים חדשים scrollTo מחזיר Promise, ו-useEffect היה מנסה להפעיל אותו כניקוי
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const enter = () => {
    try {
      localStorage.setItem(WELCOME_KEY, WELCOME);
    } catch {
      /* אין מקום בטלפון: נכנסים לספר, ובפעם הבאה המסך הזה יופיע שוב */
    }
    window.scrollTo(0, 0);
    onDone();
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
        <p>{isBack ? 'הספר שלך התחדש. המתכונים שלך כאן, כמו שהשארת אותם.' : 'זה הספר שלך. כל המתכונים שאת אוהבת, במקום אחד.'}</p>
        <TextSizeChoice title="באיזה גודל נוח לך לקרוא?" />
        <button
          className="btn btn-primary btn-xl"
          onClick={() => {
            enter();
            petalRain({ count: 18 });
          }}
        >
          לספר המתכונים
        </button>
        {recipes && !isBack && (
          <button className="link-btn" onClick={() => setRestoring(true)}>
            {RESTORE_BOOK}
          </button>
        )}
      </div>
      {restoring && (
        <RestoreSheet
          newPhone
          recipes={recipes!}
          onClose={() => setRestoring(false)}
          onRestore={async (copy) => {
            await merge(copy, true);
            // בלי עלי כותרת: היא מחפשת עכשיו אם הכול חזר, והם עוברים על שמות המתכונים
            toast('המתכונים שלך חזרו לספר');
            enter();
          }}
        />
      )}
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
