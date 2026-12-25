/** מונע שבירת שורה באמצע "6-8 דקות" או "2 כוסות", כדי שמספר לא יישאר לבד בסוף שורה */
export const keepNumbers = (text: string): string => text.replace(/(\d)([-–])(?=\d)/g, '$1\u2060$2\u2060').replace(/([\d½¼¾⅓⅔⅛]) (?=[א-ת])/g, '$1\u00a0');

/** "ל-20 דקות", אבל "לשעה וחצי" */
export const forTime = (time: string): string => (/^\d/.test(time) ? `ל-${time}` : `ל${time}`);

const FRACTION = '[½¼¾⅓⅔⅛]';
const NUMBER = `(?:(?:\\d[\\d.,]*)?${FRACTION}|\\d[\\d.,]*)`;
/** מספר או טווח שיש בו גם שבר וגם ספרה. "½" לבד לא יכול להתהפך */
const MIXED = new RegExp(`((?=[\\d.,\\u2060–-]*${FRACTION})(?!${FRACTION}(?![–-]\\d))${NUMBER}(?:\\u2060?[–-]\\u2060?${NUMBER})?)`);

/** מפריד את המספרים שיש בהם שבר ("3½", "1-1½") משאר הטקסט: במקומות האי-זוגיים נמצאים המספרים */
export const splitFractions = (text: string): string[] => text.split(MIXED);
