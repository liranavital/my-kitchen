import { useMemo } from 'react';
import { PROFILE } from '../data/profile';
import { lineOfTheDay } from '../data/dailyLines';
import { daysUntilShabbat, hebrewDateLabel } from '../lib/hebcal';
import Bloom from './Bloom';
import { hanukkahCandlesTonight, hebrewDayOfMonth, moonPath, shabbatCandlesTonight, shabbatOver } from '../lib/sky';

export type SkySlot = 'morning' | 'day' | 'evening' | 'night';

export function skySlot(d: Date): SkySlot {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 5 && h < 11) return 'morning';
  if (h >= 11 && h < 16.5) return 'day';
  if (h >= 16.5 && h < 19.5) return 'evening';
  return 'night';
}

export function greetingFor(d: Date): string {
  if (shabbatOver(d)) return 'שבוע טוב';
  const shabbat = daysUntilShabbat(d) === 0 && (d.getDay() === 6 || d.getHours() >= 16);
  if (shabbat) return 'שבת שלום';
  return { morning: 'בוקר טוב', day: 'צהריים טובים', evening: 'ערב טוב', night: 'לילה טוב' }[skySlot(d)];
}

/** מיקום השמש לכל שעה (הטקסט מימין, השמיים משמאל) */
const SUN_POS: Record<Exclude<SkySlot, 'night'>, string> = {
  morning: 'translate(64 168)',
  day: 'translate(72 70)',
  evening: 'translate(70 190)',
};

/** שמיים לפי שעת היום – שמש עולה, אור צהריים, שקיעה, ירח וכוכבים */
function SkyArt({ slot, now }: { slot: SkySlot; now: Date }) {
  const moon = moonPath(hebrewDayOfMonth(now), 24);
  const hanukkah = hanukkahCandlesTonight(now);
  const shabbat = !hanukkah && shabbatCandlesTonight(now);
  return (
    <svg className="sky-art" viewBox="0 0 400 240" preserveAspectRatio="xMinYMid slice" aria-hidden="true">
      {slot === 'night' ? (
        <>
          {[
            [40, 40, 1.6],
            [92, 92, 1.1],
            [150, 34, 1.4],
            [210, 74, 1],
            [262, 28, 1.5],
            [318, 64, 1.2],
            [360, 120, 1],
            [120, 150, 1],
            [30, 130, 1.3],
            [180, 118, 0.9],
          ].map(([x, y, r], i) => (
            <circle key={i} className="star" cx={x} cy={y} r={r} style={{ ['--i' as string]: i }} />
          ))}
          <g transform="translate(74 74)" className="moon">
            <circle r="24" fill="#f6e7b8" opacity="0.13" />
            <path d={moon.d} fill="#f6e7b8" />
          </g>
        </>
      ) : (
        <>
          <g transform={SUN_POS[slot]} opacity={hanukkah || shabbat ? 0 : 1}>
            <g className="sun">
              <circle className="sun-glow" r="70" />
              <circle className="sun-core" r="30" />
            </g>
          </g>
          <g transform="translate(250 58)">
            <g className="cloud c1">
              <ellipse cx="0" cy="0" rx="46" ry="14" />
              <ellipse cx="-14" cy="-10" rx="20" ry="14" />
              <ellipse cx="12" cy="-12" rx="24" ry="17" />
            </g>
          </g>
          <g transform="translate(130 118)">
            <g className="cloud c2">
              <ellipse cx="0" cy="0" rx="34" ry="10" />
              <ellipse cx="-10" cy="-8" rx="15" ry="10" />
              <ellipse cx="9" cy="-9" rx="18" ry="12" />
            </g>
          </g>
        </>
      )}
      {hanukkah > 0 && <Hanukkiah lit={hanukkah} />}
      {shabbat && <ShabbatCandles />}
    </svg>
  );
}

/** חנוכייה בחלון – עם בדיוק מספר הנרות של הלילה (משמאל לימין, כמו שמוסיפים) */
function Hanukkiah({ lit }: { lit: number }) {
  const xs = [0, 14, 28, 42, 70, 84, 98, 112];
  return (
    <g transform="translate(22 176)" className="window-candles">
      <rect x="-6" y="34" width="130" height="5" rx="2.5" fill="#c9a24a" />
      <rect x="53" y="18" width="6" height="18" fill="#c9a24a" />
      {/* שמש */}
      <rect x="51" y="4" width="10" height="14" rx="2" fill="#fff3dd" />
      <path className="flame" d="M56 -8c4 5 4 9 0 11c-4-2-4-6 0-11Z" fill="#ffc55c" />
      {xs.map((x, i) => {
        // הנר הראשון מימין; כל לילה מוסיפים נר משמאלו
        const on = 7 - i < lit;
        return (
          <g key={i}>
            <rect x={x} y="22" width="8" height="12" rx="1.5" fill={on ? '#fff3dd' : '#8c7a55'} opacity={on ? 1 : 0.3} />
            {on && <path className="flame" style={{ ['--i' as string]: i }} d={`M${x + 4} 10c4 5 4 9 0 11c-4-2-4-6 0-11Z`} fill="#ffc55c" />}
          </g>
        );
      })}
    </g>
  );
}

/** נרות שבת בערב שבת */
function ShabbatCandles() {
  return (
    <g transform="translate(40 178)" className="window-candles">
      {[0, 26].map((x, i) => (
        <g key={i}>
          <rect x={x - 7} y="30" width="22" height="6" rx="3" fill="#c9a24a" />
          <rect x={x} y="4" width="8" height="27" rx="2" fill="#fff6e6" />
          <path className="flame" style={{ ['--i' as string]: i }} d={`M${x + 4} -9c5 6 5 11 0 13c-5-2-5-7 0-13Z`} fill="#ffc55c" />
        </g>
      ))}
    </g>
  );
}

export default function SkyHero({ now, line }: { now: Date; line?: string | null }) {
  const slot = skySlot(now);
  const date = useMemo(() => {
    const weekday = new Intl.DateTimeFormat('he', { weekday: 'long' }).format(now);
    return `${weekday} · ${hebrewDateLabel(now)}`;
  }, [now]);
  return (
    <section className={`sky-hero sky-${slot}`} aria-label="ברכה">
      <SkyArt slot={slot} now={now} />
      <div className="sky-content">
        <div className="sky-brand">
          <Bloom size={22} animate={false} />
          <span>{PROFILE.appTitle}</span>
        </div>
        <h1 className="sky-greeting">
          {greetingFor(now)}, {PROFILE.name}
        </h1>
        <p className="sky-date">{date}</p>
        {line !== '' && <p className="sky-line">{line || lineOfTheDay(now)}</p>}
      </div>
    </section>
  );
}
