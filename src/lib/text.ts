/** מונע שבירת שורה באמצע "6-8 דקות" או "2 כוסות", כדי שמספר לא יישאר לבד בסוף שורה */
export const keepNumbers = (text: string): string => text.replace(/(\d)([-–])(?=\d)/g, '$1\u2060$2\u2060').replace(/([\d½¼¾⅓⅔]) (?=[א-ת])/g, '$1\u00a0');
