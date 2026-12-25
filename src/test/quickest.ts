/** כמה הבדיקה עצמה עבדה, באלפיות שנייה. זמן מעבד ולא שעון: במחשב עמוס השעון סופר גם את ההמתנה בתור */
const worked = (): number => {
  const { process } = globalThis as unknown as { process: { threadCpuUsage?(): { user: number; system: number } } };
  const cpu = process.threadCpuUsage?.();
  return cpu ? (cpu.user + cpu.system) / 1000 : performance.now();
};

/** הטובה מבין שלוש ריצות. עומס מאט, אבל אף פעם לא מזרז. כשהראשונה כבר מתחת ל-enough לא חוזרים */
export function quickest(run: () => void, enough: number): number {
  let best = Infinity;
  for (let i = 0; i < 3 && best >= enough; i++) {
    const start = worked();
    run();
    best = Math.min(best, worked() - start);
  }
  return best;
}
