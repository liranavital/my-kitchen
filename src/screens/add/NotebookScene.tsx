/** מה שעומד על המדף במסך ההוספה: מחברת מתכונים וצנצנת עם עפרונות */
export default function NotebookScene() {
  return (
    <svg className="notebook-scene" viewBox="0 0 150 118">
      <defs>
        <pattern id="nb-check" width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill="#fffaf1" />
          <rect width="5" height="10" fill="#be4228" opacity="0.42" />
          <rect width="10" height="5" fill="#be4228" opacity="0.42" />
        </pattern>
      </defs>
      {/* צנצנת */}
      <g strokeLinecap="round">
        <path d="M30 66 24 22" stroke="#e0a83c" strokeWidth="6.5" />
        <path d="M24 22 23 14" stroke="#33231a" strokeWidth="3" />
        <path d="M38 66 41 16" stroke="#7d8f42" strokeWidth="6.5" />
        <path d="M41 16 41.5 9" stroke="#33231a" strokeWidth="3" />
        <path d="M46 66 57 30" stroke="#c9563a" strokeWidth="6.5" />
        <path d="M57 30 59 23" stroke="#33231a" strokeWidth="3" />
      </g>
      <path d="M17 62h42v48a8 8 0 0 1-8 8H25a8 8 0 0 1-8-8Z" fill="#c9dfe2" />
      <path d="M17 62h42v9H17Z" fill="#a9c9cd" />
      <path d="M23 78v28" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
      {/* מחברת */}
      <g transform="rotate(-4 106 118)">
        <rect x="75" y="17" width="66" height="99" rx="4" fill="#f3e6cd" />
        <rect x="71" y="13" width="66" height="101" rx="5" fill="url(#nb-check)" stroke="#a9563f" strokeWidth="1.5" />
        <path d="M126 13h6a5 5 0 0 1 5 5v91a5 5 0 0 1-5 5h-6Z" fill="#a03c22" />
        <rect x="79" y="36" width="40" height="42" rx="5" fill="#fffdf9" stroke="#e8d6ba" />
        <path d="M99 68s-12-7-12-15.5A6.5 6.5 0 0 1 99 48.5a6.5 6.5 0 0 1 12 4C111 61 99 68 99 68Z" fill="#b5452a" />
        <path d="M88 114v-9l4 4 4-4v12Z" fill="#e0a83c" />
      </g>
    </svg>
  );
}
