import { hanukkahCandlesTonight, hebrewDayOfMonth, moonPath, shabbatCandlesTonight, shabbatOver } from '../../lib/sky';
import { daysUntilShabbat } from '../../lib/hebcal';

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

/** שמיים למעלה, שמיים באופק, גבעות */
const SKY: Record<SkySlot, [string, string, string, string]> = {
  morning: ['#a9d8ec', '#fdeac2', '#a9bd6e', '#8aa554'],
  day: ['#7fc3e6', '#dcf1f7', '#9dba62', '#7ea04a'],
  evening: ['#c97b86', '#fbc987', '#7f8a4e', '#66723c'],
  night: ['#1c2a4e', '#43517f', '#2f3f3a', '#25332f'],
};
const SUN: Record<Exclude<SkySlot, 'night'>, [number, number]> = { morning: [98, 84], day: [96, 40], evening: [98, 98] };

/** חלון המטבח: השמיים לפי השעה, הירח לפי התאריך העברי, ועל האדן עציץ. בחנוכה ובערב שבת גם נרות */
export default function KitchenWindow({ now }: { now: Date }) {
  const slot = skySlot(now);
  const [top, horizon, hill, hillFront] = SKY[slot];
  const candles = hanukkahCandlesTonight(now);
  const shabbat = !candles && shabbatCandlesTonight(now);
  return (
    <svg className="kitchen-window" viewBox="0 0 152 150">
      <defs>
        <linearGradient id="kw-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={top} />
          <stop offset="0.8" stopColor={horizon} />
        </linearGradient>
        <clipPath id="kw-glass">
          <path d="M20 141V70a56 56 0 0 1 112 0v71Z" />
        </clipPath>
        <pattern id="kw-check" width="9" height="9" patternUnits="userSpaceOnUse">
          <rect width="9" height="9" fill="#fffaf1" />
          <rect width="4.5" height="9" fill="#be4228" opacity="0.4" />
          <rect width="9" height="4.5" fill="#be4228" opacity="0.4" />
        </pattern>
      </defs>
      <path d="M9 150V70a67 67 0 0 1 134 0v80Z" fill="#8d5d33" opacity="0.22" transform="translate(0 2)" />
      <path d="M10 150V70a66 66 0 0 1 132 0v80Z" fill="#fff8ec" />
      <g clipPath="url(#kw-glass)">
        <rect x="18" y="10" width="116" height="134" fill="url(#kw-sky)" />
        {slot === 'night' ? (
          <>
            {[
              [44, 44, 1.5],
              [62, 28, 1.1],
              [58, 68, 1],
              [84, 60, 1.2],
              [116, 78, 1.1],
              [40, 84, 0.9],
            ].map(([x, y, r], i) => (
              <circle key={i} className="kw-star" cx={x} cy={y} r={r} fill="#fff6d8" style={{ animationDelay: `${i * 0.7}s` }} />
            ))}
            <g transform="translate(100 46)">
              <circle r="15" fill="#f6e7b8" opacity="0.14" />
              <path d={moonPath(hebrewDayOfMonth(now), 14).d} fill="#f8ebc2" />
            </g>
          </>
        ) : (
          <>
            <circle cx={SUN[slot][0]} cy={SUN[slot][1]} r="24" fill="#fff2c4" opacity="0.5" />
            <circle cx={SUN[slot][0]} cy={SUN[slot][1]} r="14" fill={slot === 'evening' ? '#f7a04a' : '#ffd766'} />
            <g className="kw-cloud" fill="#fff" opacity={slot === 'evening' ? 0.6 : 0.9}>
              <ellipse cx="50" cy="60" rx="17" ry="6" />
              <ellipse cx="45" cy="56" rx="8" ry="6" />
              <ellipse cx="54" cy="54" rx="9" ry="7" />
            </g>
          </>
        )}
        <path d="M14 116c22-16 44-18 64-8s40 8 62-6v44H14Z" fill={hill} />
        <path d="M14 130c26-12 50-12 70-5s36 6 56-1v24H14Z" fill={hillFront} />
        {/* וילונות */}
        <path d="M12 8h46c0 34-10 62-28 80-4 4-6 30-6 56H12Z" fill="url(#kw-check)" />
        <path d="M140 8H94c0 34 10 62 28 80 4 4 6 30 6 56h12Z" fill="url(#kw-check)" />
        <path d="M58 8c0 34-10 62-28 80M94 8c0 34 10 62 28 80" fill="none" stroke="#a63a22" strokeOpacity="0.35" strokeWidth="1.6" />
        <rect x="18" y="85" width="13" height="5" rx="2.5" fill="#c05236" />
        <rect x="121" y="85" width="13" height="5" rx="2.5" fill="#c05236" />
      </g>
      <path d="M20 141V70a56 56 0 0 1 112 0v71Z" fill="none" stroke="#e3cfae" strokeWidth="2" />
      <path d="M76 14v127M20 74h112" stroke="#fff8ec" strokeWidth="4.5" />
      <rect x="3" y="140" width="146" height="10" rx="3" fill="#fff8ec" />
      <rect x="3" y="146" width="146" height="4" rx="2" fill="#e3cfae" />
      {candles > 0 ? <Hanukkiah lit={candles} /> : shabbat ? <ShabbatCandles /> : <Pot />}
    </svg>
  );
}

function Pot() {
  return (
    <g transform="translate(48 88)">
      <path d="M0 38c-1-10 0-16 1-24M0 32c-6-2-10-7-11-13 7 1 11 6 11 13ZM1 28c5-3 8-7 9-13-6 2-9 7-9 13Z" fill="#6d8038" stroke="#6d8038" strokeWidth="2" strokeLinecap="round" />
      <g transform="translate(1 10)">
        {[0, 60, 120, 180, 240, 300].map((r) => (
          <ellipse key={r} cx="0" cy="-7.5" rx="4.6" ry="7" fill="#d9573a" transform={`rotate(${r})`} />
        ))}
        <circle r="4.4" fill="#f3c04d" />
      </g>
      <path d="M-13 36h26l-3 17h-20Z" fill="#c4683f" />
      <rect x="-15" y="33" width="30" height="6" rx="2" fill="#d57c50" />
    </g>
  );
}

const FLAME = (x: number, y: number) => `M${x} ${y}c3 4 3 7 0 9c-3-2-3-5 0-9Z`;

/** חנוכייה עם בדיוק מספר הנרות של הלילה. הנר הראשון מימין, וכל לילה מוסיפים משמאלו */
function Hanukkiah({ lit }: { lit: number }) {
  return (
    <g transform="translate(34 104)">
      <rect x="0" y="32" width="84" height="4" rx="2" fill="#c9a24a" />
      <rect x="39" y="14" width="6" height="20" fill="#c9a24a" />
      <rect x="39" y="2" width="6" height="13" rx="1.5" fill="#fff3dd" />
      <path className="kw-flame" d={FLAME(42, -8)} fill="#ffb938" />
      {[2, 11, 20, 29, 49, 58, 67, 76].map((x, i) => {
        const on = 7 - i < lit;
        return (
          <g key={x}>
            <rect x={x} y={on ? 20 : 27} width="6" height={on ? 12 : 5} rx="1.5" fill={on ? '#fff3dd' : '#c9a24a'} />
            {on && <path className="kw-flame" d={FLAME(x + 3, 10)} fill="#ffb938" />}
          </g>
        );
      })}
    </g>
  );
}

function ShabbatCandles() {
  return (
    <g transform="translate(56 100)">
      {[0, 24].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path d="M0 40h16l-4-8H4Z" fill="#c9a24a" />
          <rect x="4.5" y="10" width="7" height="24" rx="1.5" fill="#fff6e6" />
          <path className="kw-flame" d="M8 -3c4 5 4 9 0 12c-4-3-4-7 0-12Z" fill="#ffb938" />
        </g>
      ))}
    </g>
  );
}
