/** תמונה שנשמרת במתכון: קטנה, כדי לא למלא את הזיכרון של הטלפון */
export const compressImage = (file: Blob): Promise<string> => toJpeg(file, 1200, 0.82);

/** מקטין לצד הארוך הזה, ומחזיר data URL */
export function toJpeg(file: Blob, longestSide: number, quality: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, longestSide / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const pen = canvas.getContext('2d')!;
      // ל-JPEG אין שקיפות: בלי רקע לבן, צילום מסך או ציור שקוף היו יוצאים על שחור
      pen.fillStyle = '#fff';
      pen.fillRect(0, 0, canvas.width, canvas.height);
      pen.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('לא הצלחתי לפתוח את התמונה. אפשר לנסות תמונה אחרת.'));
    };
    img.src = url;
  });
}
