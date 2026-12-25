import { splitFractions, keepNumbers } from '../lib/text';

/** טקסט עם כמויות. "3½" בתוך עברית מתהפך (החצי עובר לשמאל של ה-3), ולכן הוא מקבל כיוון משלו */
export default function Words({ children }: { children: string }) {
  return splitFractions(keepNumbers(children)).map((part, i) => (i % 2 ? <bdi key={i} dir="ltr">{part}</bdi> : part));
}
