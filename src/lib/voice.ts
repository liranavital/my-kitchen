/** פענוח פקודה קולית בעברית מתוך תמליל – לפי מילים שלמות (כדי ש"קדימה" לא ייתפס כ"די") */
export type VoiceCommand = 'next' | 'prev' | 'repeat' | 'timer' | 'stop' | 'ingredients' | 'steps';

const RULES: [VoiceCommand, string[]][] = [
  ['stop', ['עצור', 'עצרי', 'סטופ', 'תפסיק', 'תפסיקי', 'שקט', 'די']],
  ['timer', ['טיימר', 'שעון']],
  ['prev', ['קודם', 'הקודם', 'אחורה', 'חזור', 'חזרי', 'תחזור', 'תחזרי']],
  ['next', ['הבא', 'הבאה', 'הלאה', 'קדימה', 'המשך', 'המשיכי', 'תמשיך', 'תמשיכי', 'סיימתי', 'next']],
  ['repeat', ['שוב', 'תקריא', 'תקריאי', 'הקרא', 'הקריאי', 'תחזרי על זה', 'עוד פעם', 'לא שמעתי']],
  ['ingredients', ['מצרכים', 'המצרכים', 'רכיבים']],
  ['steps', ['שלבים', 'השלבים', 'הוראות']],
];

export function parseVoiceCommand(transcript: string): VoiceCommand | null {
  const text = ` ${transcript.toLowerCase().replace(/[.,!?״"']/g, ' ').replace(/\s+/g, ' ').trim()} `;
  for (const [cmd, words] of RULES) {
    // מילה שלמה, עם ו' החיבור אופציונלית ("והבא")
    if (words.some((w) => text.includes(` ${w} `) || text.includes(` ו${w} `))) return cmd;
  }
  return null;
}
