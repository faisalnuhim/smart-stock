export const DAY = 24 * 60 * 60 * 1000; // طول اليوم بالميلي ثانية
export const OFFSET = 3 * 60 * 60 * 1000; // توقيت السعودية يسبق التوقيت العالمي بثلاث ساعات

export const dayOf = (date: Date) => new Date(date.getTime() + OFFSET).toISOString().slice(0, 10); // يوم العملية بتوقيت السعودية

export const readDay = (value: unknown) => { // تحويل نص التاريخ إلى بداية اليوم بتوقيت السعودية، أو null إذا كان غير صحيح
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null; // الشكل غير صحيح
  const time = Date.parse(`${value}T00:00:00Z`) - OFFSET; // بداية اليوم
  return Number.isNaN(time) || dayOf(new Date(time)) !== value ? null : time; // تاريخ غير موجود مثل 31 فبراير
}; // نهاية الدالة
