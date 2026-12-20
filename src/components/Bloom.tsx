/**
 * פרח – המוטיב של האפליקציה (על שם פרח). עלי כותרת בשתי שכבות שנפתחים אחד אחרי השני.
 * animate=false: מוצג פתוח, בלי אנימציה.
 */
const BACK = 8;
const FRONT = 8;

export default function Bloom({
  size = 120,
  animate = true,
  bud = false,
  className = '',
}: {
  size?: number;
  animate?: boolean;
  /** הלב הזהוב כבר גלוי מההתחלה (כמו בתמונת הפתיחה של האייפון) והעלים נפתחים סביבו */
  bud?: boolean;
  className?: string;
}) {
  return (
    <svg className={`bloom ${animate ? 'animate' : ''} ${bud ? 'bud' : ''} ${className}`} width={size} height={size} viewBox="-100 -100 200 200" aria-hidden="true">
      <defs>
        <radialGradient id="bloom-back" cx="0" cy="0" r="1">
          <stop offset="0%" stopColor="#f6b49a" />
          <stop offset="100%" stopColor="#d4573e" />
        </radialGradient>
        <linearGradient id="bloom-front" x1="0" y1="0" x2="0" y2="-1">
          <stop offset="0%" stopColor="#f08a6b" />
          <stop offset="100%" stopColor="#fbd3c1" />
        </linearGradient>
        <radialGradient id="bloom-core" cx="-0.3" cy="-0.3" r="1">
          <stop offset="0%" stopColor="#ffe9a8" />
          <stop offset="60%" stopColor="#e8c46a" />
          <stop offset="100%" stopColor="#c9a24a" />
        </radialGradient>
      </defs>
      <g className="bloom-back">
        {Array.from({ length: BACK }, (_, i) => (
          <g key={i} className="petal" style={{ ['--r' as string]: `${(360 / BACK) * i + 22.5}deg`, ['--i' as string]: i }}>
            <path d="M0 0C-22-20-26-62 0-86C26-62 22-20 0 0Z" fill="url(#bloom-back)" />
          </g>
        ))}
      </g>
      <g className="bloom-front">
        {Array.from({ length: FRONT }, (_, i) => (
          <g key={i} className="petal" style={{ ['--r' as string]: `${(360 / FRONT) * i}deg`, ['--i' as string]: i + BACK }}>
            <path d="M0 0C-17-15-20-47 0-66C20-47 17-15 0 0Z" fill="url(#bloom-front)" />
            <path d="M0-8C-3-22-3-40 0-52" stroke="#fff" strokeOpacity=".45" strokeWidth="2" strokeLinecap="round" fill="none" />
          </g>
        ))}
      </g>
      <g className="bloom-core">
        <circle r="22" fill="url(#bloom-core)" />
        {Array.from({ length: 10 }, (_, i) => {
          const a = (i / 10) * Math.PI * 2;
          return <circle key={i} cx={Math.cos(a) * 12} cy={Math.sin(a) * 12} r="2.2" fill="#a8782a" opacity=".55" />;
        })}
        <circle cx="-6" cy="-7" r="6" fill="#fff" opacity=".35" />
      </g>
    </svg>
  );
}
