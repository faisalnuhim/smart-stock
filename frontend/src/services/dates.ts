const DAY = 86_400_000; // طول اليوم بالميلي ثانية

export const today = () => // تاريخ اليوم بتوقيت السعودية، مثل 2026-12-28
  new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10); // توقيت السعودية يسبق العالمي بثلاث ساعات
export const shiftDay = (day: string, days: number) => // يوم قبل أو بعد
  new Date(Date.parse(day) + days * DAY).toISOString().slice(0, 10); // إضافة الأيام
