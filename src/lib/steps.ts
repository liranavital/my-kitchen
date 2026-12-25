import { isHeaderLine } from './scale';

export interface CookStep {
  text: string;
  /** כותרת שהופיעה לפני השלב, למשל "לקרם" */
  section?: string;
}

/** שלבי ההכנה בלי שורות הכותרת: הכותרת נצמדת לשלבים שאחריה, כדי שהמספור יהיה רק של שלבים אמיתיים */
export function cookSteps(steps: string[]): CookStep[] {
  const result: CookStep[] = [];
  let section: string | undefined;
  for (const text of steps) {
    if (isHeaderLine(text)) section = text.replace(/\s*[:：]\s*$/, '');
    else result.push(section ? { text, section } : { text });
  }
  return result;
}
