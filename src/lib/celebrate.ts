/**
 * חגיגה בעלי כותרת: פריחה קטנה מנקודה (לב שנלחץ) או "גשם" עדין על כל המסך.
 * ציור על canvas אחד זמני – קל לאייפון, ונמחק בסוף. מכבד "הפחתת תנועה".
 */
const COLORS = ['#f08a6b', '#fbd3c1', '#d4573e', '#e8c46a', '#f6b49a', '#ffffff', '#c9a24a'];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  size: number;
  color: string;
  life: number;
  ttl: number;
  heart: boolean;
  sway: number;
}

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function run(particles: Particle[], gravity: number) {
  if (reduced() || typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.className = 'celebrate-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas.remove();
  ctx.scale(dpr, dpr);

  let last = performance.now();
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, w, h);
    let alive = 0;
    for (const p of particles) {
      p.life += dt;
      if (p.life > p.ttl) continue;
      alive++;
      p.vy += gravity * dt;
      p.vx *= p.sway ? 0.99 : 0.9;
      if (!p.sway) p.vy *= 0.9;
      p.x += (p.vx + (p.sway ? Math.sin(p.life * 3 + p.sway) * 18 : 0)) * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      const fade = Math.min(1, (p.ttl - p.life) / 0.6);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      if (p.heart) {
        const s = p.size / 16;
        ctx.scale(s, s);
        ctx.moveTo(0, 5);
        ctx.bezierCurveTo(-9, -1, -7, -9, 0, -5);
        ctx.bezierCurveTo(7, -9, 9, -1, 0, 5);
      } else {
        // עלה כותרת: אליפסה מחודדת
        ctx.ellipse(0, 0, p.size * 0.38, p.size * 0.62, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }
    if (alive > 0) requestAnimationFrame(tick);
    else canvas.remove();
  };
  requestAnimationFrame(tick);
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** "גשם" עדין של עלי כותרת על כל המסך – לרגעים גדולים */
export function petalRain({ count }: { count: number }) {
  const w = window.innerWidth;
  const particles: Particle[] = Array.from({ length: count }, (_, i) => ({
    x: rand(0, w),
    y: rand(-window.innerHeight * 0.6, -10),
    vx: rand(-30, 30),
    vy: rand(90, 190),
    rot: rand(0, Math.PI),
    vr: rand(-3, 3),
    size: rand(10, 18),
    color: COLORS[i % COLORS.length],
    life: 0,
    ttl: rand(3.2, 4.6),
    heart: i % 9 === 0,
    sway: rand(0, 6),
  }));
  run(particles, 40);
}

/**
 * "פריחה קטנה": 6 עלי כותרת זהב-אלמוג שנפתחים סביב נקודה ונעלמים – לתגובות קטנות (לב).
 * קטן, קצר ושקט – כדי שלא יהפוך ל"טפט" אחרי השימוש העשירי.
 */
function petalPop(x: number, y: number) {
  const n = 6;
  const particles: Particle[] = Array.from({ length: n }, (_, i) => {
    const angle = (i / n) * Math.PI * 2 - Math.PI / 2;
    const speed = 70;
    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      rot: angle + Math.PI / 2,
      vr: 0,
      size: 9,
      color: i % 2 ? '#e8c46a' : '#f08a6b',
      life: 0,
      ttl: 0.55,
      heart: false,
      sway: 0,
    };
  });
  run(particles, 0);
}

/** פריחה קטנה מאמצע כפתור */
export function petalPopFrom(el: Element | null) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  petalPop(r.left + r.width / 2, r.top + r.height / 2);
}
