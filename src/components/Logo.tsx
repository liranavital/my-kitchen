/** הלוגו: סיר חם שהידית של המכסה שלו היא לב */
export default function Logo({ size = 64, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <path d="M36 28q5-6 0-12M64 28q-5-6 0-12M50 22q5-6 0-12" fill="none" stroke="#c9a24a" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M50 54C37 46 36 33 44.5 32.5c2.8-.2 4.6 1.6 5.5 3.6.9-2 2.7-3.8 5.5-3.6C64 33 63 46 50 54Z" fill="#d4573e" />
      <rect x="20" y="54" width="60" height="7" rx="3.5" fill="#6b7a3a" />
      <rect x="11" y="65" width="14" height="7" rx="3.5" fill="#9e4a2f" />
      <rect x="75" y="65" width="14" height="7" rx="3.5" fill="#9e4a2f" />
      <path d="M22 63h56v13a14 14 0 0 1-14 14H36a14 14 0 0 1-14-14Z" fill="#c0603f" />
      <path d="M30 70h40" stroke="#f3d9b8" strokeWidth="2.4" strokeLinecap="round" opacity=".7" />
    </svg>
  );
}
