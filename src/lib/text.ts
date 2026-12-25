/** מונע שבירת שורה באמצע "6-8 דקות" או "2 כוסות", כדי שמספר לא יישאר לבד בסוף שורה */
export const keepNumbers = (text: string): string => text.replace(/(\d)([-–])(?=\d)/g, '$1\u2060$2\u2060').replace(/([\d½¼¾⅓⅔⅛]) (?=[א-ת])/g, '$1\u00a0');

/** "ל-20 דקות", אבל "לשעה וחצי" */
export const forTime = (time: string): string => (/^\d/.test(time) ? `ל-${time}` : `ל${time}`);
