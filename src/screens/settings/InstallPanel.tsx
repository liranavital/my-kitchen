import { useEffect, useState, type ReactNode } from 'react';
import type { Recipe } from '../../types';
import Icon from '../../components/Icon';
import { useToast } from '../../components/Toast';
import { isHers, RESTORE_BOOK } from '../../lib/backup';
import { canPromptInstall, isIOS, isStandalone, onInstallChange, promptInstall } from '../../lib/install';

/** מה מחפשים על המסך, ומה עושים איתו */
const IPHONE: [ReactNode, ReactNode][] = [
  [
    <Icon name="share" />,
    <>
      לוחצים על הסימן הזה, <b>שיתוף</b>
      <small>לא רואים אותו? הוא מאחורי שלוש הנקודות</small>
    </>,
  ],
  [
    <Icon name="plus" />,
    <>
      יורדים ברשימה עד <b>הוספה למסך הבית</b>
    </>,
  ],
  [
    <Icon name="check" />,
    <>
      לוחצים למעלה <b>הוספה</b>, וזהו
    </>,
  ],
];
const ANDROID: [ReactNode, ReactNode][] = [
  ['⋮', <>לוחצים למעלה, בפינה, על שלוש הנקודות</>],
  [
    <Icon name="plus" />,
    <>
      בוחרים <b>הוספה למסך הבית</b>
    </>,
  ],
  [
    <Icon name="check" />,
    <>
      לוחצים <b>התקנה</b>, וזהו
    </>,
  ],
];

export default function InstallPanel({ recipes }: { recipes: Recipe[] }) {
  const toast = useToast();
  const [oneTap, setOneTap] = useState(canPromptInstall);
  useEffect(() => onInstallChange(() => setOneTap(canPromptInstall())), []);
  if (isStandalone()) return null;
  return (
    <section className="panel">
      <h2>הספר במסך הבית</h2>
      <p className="hint">ככה הוא נפתח בלחיצה אחת, כמו וואטסאפ. וגם המתכונים שמורים בו טוב יותר.</p>
      {/* באייפון לאפליקציה שבמסך הבית יש זיכרון נפרד מהדפדפן. בלי ההסבר היה נראה שהכול נמחק */}
      {isIOS() && recipes.some(isHers) && (
        <p className="copy-note">
          המתכונים שכתבת כאן לא עוברים לשם לבד. קודם שולחים עותק. אחרי ההוספה פותחים את הספר ממסך הבית, ולוחצים שם "{RESTORE_BOOK}".
        </p>
      )}
      {oneTap ? (
        <button className="btn btn-olive btn-xl install-now" onClick={async () => (await promptInstall()) && toast('האפליקציה מחכה לך במסך הבית')}>
          <Icon name="plus" /> להוסיף למסך הבית
        </button>
      ) : (
        <details className="install-how">
          <summary>
            איך עושים את זה? <Icon name="chevron" size={22} />
          </summary>
          <ol className="install-steps">
            {(isIOS() ? IPHONE : ANDROID).map(([sign, text], i) => (
              <li key={i}>
                <span className="install-sign" aria-hidden="true">
                  {sign}
                  <i>{i + 1}</i>
                </span>
                <span>{text}</span>
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}
