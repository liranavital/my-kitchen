import './welcome.css';
import { useEffect, useRef, useState } from 'react';
import Bloom from '../../components/Bloom';
import Icon from '../../components/Icon';
import { PROFILE } from '../../data/profile';
import { ALL_ART, artUrl } from '../../lib/art';
import { isIOS, isStandalone } from '../../lib/install';
import { petalRain } from '../../lib/celebrate';

export const WELCOME_KEY = 'mk:welcomed';
export const hasWelcomed = () => !!localStorage.getItem(WELCOME_KEY);

type Scene = 'bloom' | 'hello' | 'tour' | 'install';

const TOUR = [
  {
    title: 'כל המתכונים שלך, במקום אחד',
    text: 'מחפשים לפי שם, מצרך או חג, ושומרים את האהובים בלב.',
    visual: 'cards',
  },
  {
    title: 'מבשלים בנחת',
    text: 'שלב אחרי שלב באותיות גדולות, טיימר שמזהה זמנים לבד, והמסך לא נכבה.',
    visual: 'cook',
  },
  {
    title: 'חכם, ומשפחתי',
    text: 'מה יש לי במקרר, רשימת קניות מסודרת, ושיתוף מתכון למשפחה בלחיצה.',
    visual: 'family',
  },
] as const;

function FoodArt({ k, className = '' }: { k: (typeof ALL_ART)[number]; className?: string }) {
  const url = artUrl(k);
  return url ? <img className={`welcome-art ${className}`} src={url} alt="" /> : <span className={`welcome-art emoji ${className}`}>🍲</span>;
}

function TourVisual({ kind }: { kind: (typeof TOUR)[number]['visual'] }) {
  if (kind === 'cards')
    return (
      <div className="tv-cards" aria-hidden="true">
        {(['challah', 'shakshuka', 'cake'] as const).map((k, i) => (
          <div key={k} className={`tv-card c${i}`}>
            <FoodArt k={k} />
          </div>
        ))}
      </div>
    );
  if (kind === 'cook')
    return (
      <div className="tv-cook" aria-hidden="true">
        <div className="tv-step">
          <span className="tv-num">2</span>
          <span>מוסיפים את העגבניות ומבשלים</span>
        </div>
        <div className="tv-timer">
          <Icon name="timer" size={20} /> 15:00
        </div>
      </div>
    );
  return (
    <div className="tv-family" aria-hidden="true">
      <div className="tv-chips">
        <span>✓ ביצים</span>
        <span>✓ עגבניות</span>
        <span>בצל</span>
      </div>
      <div className="tv-bubble">
        שלחתי לך את המתכון של העוגה ❤️
        <small>📲 להוספה לספר בלחיצה</small>
      </div>
    </div>
  );
}

/** קבלת הפנים בפתיחה הראשונה – רגע קטן של קסם, ואז לעניין */
export default function Welcome({ onDone }: { onDone: () => void }) {
  const [scene, setScene] = useState<Scene>('bloom');
  const [slide, setSlide] = useState(0);
  const primary = useRef<HTMLButtonElement>(null);
  const needsInstall = !isStandalone();

  useEffect(() => {
    if (scene !== 'bloom') return;
    const t = window.setTimeout(() => setScene('hello'), 4300);
    return () => window.clearTimeout(t);
  }, [scene]);

  // מקלדת/קורא מסך: הפוקוס עובר לכפתור הראשי בכל שלב (בלי טבעת פוקוס במגע)
  useEffect(() => {
    if (scene !== 'bloom') primary.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
  }, [scene, slide]);

  const finish = () => {
    localStorage.setItem(WELCOME_KEY, '1');
    onDone();
    window.setTimeout(() => petalRain(), 250);
  };

  const next = () => {
    if (scene === 'hello') return setScene('tour');
    if (scene === 'tour') {
      if (slide < TOUR.length - 1) return setSlide(slide + 1);
      return needsInstall ? setScene('install') : finish();
    }
    finish();
  };

  // החלקה בין כרטיסי הסיור (ימינה = הבא, כמו בספר עברי)
  const touch = useRef<number | null>(null);
  const onTouchStart = (e: React.TouchEvent) => (touch.current = e.touches[0].clientX);
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touch.current === null || scene !== 'tour') return;
    const dx = e.changedTouches[0].clientX - touch.current;
    touch.current = null;
    if (dx > 50) next();
    else if (dx < -50 && slide > 0) setSlide(slide - 1);
  };

  return (
    <div className={`welcome scene-${scene}`} role="dialog" aria-modal="true" aria-label={`ברוכה הבאה, ${PROFILE.name}`} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <div className="welcome-sky" aria-hidden="true">
        {Array.from({ length: 16 }, (_, i) => (
          <span key={i} className="mote" style={{ ['--i' as string]: i }} />
        ))}
      </div>

      <button className="welcome-skip" onClick={finish}>
        דילוג
      </button>

      {(scene === 'bloom' || scene === 'hello') && (
        <div className="welcome-stage" onClick={() => scene === 'bloom' && setScene('hello')}>
          <Bloom size={scene === 'bloom' ? 210 : 120} bud className="welcome-bloom" />
          {scene === 'bloom' ? (
            <div className="welcome-name">
              <p className="welcome-hi">שלום,</p>
              <h1>{PROFILE.name}</h1>
            </div>
          ) : (
            <div className="welcome-hello">
              <p className="welcome-kicker">{PROFILE.name}, ברוכה הבאה</p>
              <h1>{PROFILE.appTitle}</h1>
              <p className="welcome-sub">כל הטעמים, הריחות והמתכונים האהובים – במקום אחד</p>
              <div className="welcome-art-row" aria-hidden="true">
                {ALL_ART.slice(0, 5).map((k, i) => (
                  <span key={k} style={{ ['--i' as string]: i }}>
                    <FoodArt k={k} />
                  </span>
                ))}
              </div>
              <button ref={primary} className="btn btn-primary btn-xl welcome-cta" onClick={next}>
                בואי נראה מה יש בפנים
              </button>
            </div>
          )}
        </div>
      )}

      {scene === 'tour' && (
        <div className="welcome-tour">
          <div className="tour-card" key={slide} aria-live="polite">
            <TourVisual kind={TOUR[slide].visual} />
            <h2>{TOUR[slide].title}</h2>
            <p>{TOUR[slide].text}</p>
          </div>
          <div className="tour-dots" aria-hidden="true">
            {TOUR.map((_, i) => (
              <span key={i} className={i === slide ? 'on' : ''} />
            ))}
          </div>
          <div className="tour-actions">
            <button ref={primary} className="btn btn-primary btn-xl" onClick={next}>
              {slide < TOUR.length - 1 ? 'הבא' : needsInstall ? 'כמעט סיימנו' : 'יאללה, מתחילים 👩‍🍳'}
            </button>
            {slide > 0 && (
              <button className="btn btn-ghost" onClick={() => setSlide(slide - 1)}>
                הקודם
              </button>
            )}
          </div>
        </div>
      )}

      {scene === 'install' && (
        <div className="welcome-install">
          <Bloom size={84} animate={false} />
          <h2>שהמטבח יהיה תמיד קרוב</h2>
          <p className="welcome-sub">מוסיפים את האפליקציה למסך הבית, ופותחים אותה כמו כל אפליקציה אחרת.</p>
          {isIOS() ? (
            <ol className="install-guide">
              <li>
                <span className="ig-icon">
                  <Icon name="share" size={24} />
                </span>
                <span>
                  לוחצים על <strong>כפתור השיתוף</strong> בספארי (או על <strong>⋯</strong> ואז "שיתוף")
                </span>
              </li>
              <li>
                <span className="ig-icon">＋</span>
                <span>
                  בוחרים <strong>"הוספה למסך הבית"</strong>
                </span>
              </li>
              <li>
                <span className="ig-icon">🌸</span>
                <span>
                  לוחצים <strong>"הוסף"</strong> – וזהו!
                </span>
              </li>
            </ol>
          ) : (
            <ol className="install-guide">
              <li>
                <span className="ig-icon">⋮</span>
                <span>
                  פותחים את <strong>תפריט הדפדפן</strong>
                </span>
              </li>
              <li>
                <span className="ig-icon">＋</span>
                <span>
                  בוחרים <strong>"הוספה למסך הבית"</strong> או <strong>"התקנת אפליקציה"</strong>
                </span>
              </li>
            </ol>
          )}
          <button ref={primary} className="btn btn-primary btn-xl" onClick={finish}>
            יאללה, מתחילים 👩‍🍳
          </button>
        </div>
      )}
    </div>
  );
}
