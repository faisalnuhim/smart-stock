const LIMIT = 5; // عدد المحاولات الخاطئة المسموحة
const WAIT = 15 * 60 * 1000; // مدة التوقف: 15 دقيقة

const attempts = new Map<string, { count: number; until: number }>(); // المحاولات محفوظة في الذاكرة، وتبدأ من جديد إذا أعيد تشغيل السيرفر

export const tryAttempt = (key: string) => { // تسجيل محاولة، ويرجع عدد الدقائق المتبقية إذا كان موقوفًا، أو صفرًا إذا كان مسموحًا
  const now = Date.now(); // الوقت الحالي
  if (attempts.size > 10_000) { // تنظيف المحاولات المنتهية حتى لا تكبر الذاكرة
    for (const [oldKey, old] of attempts) if (old.until <= now) attempts.delete(oldKey); // حذف القديم
  } // نهاية الشرط
  const saved = attempts.get(key); // المحاولات السابقة
  const current = saved && saved.until > now ? saved : { count: 0, until: 0 }; // نبدأ من جديد إذا انتهت المدة
  if (current.count >= LIMIT) return Math.ceil((current.until - now) / 60_000); // موقوف
  attempts.set(key, { count: current.count + 1, until: now + WAIT }); // نحسبها قبل الفحص حتى لا تنفع المحاولات المتزامنة
  return 0; // مسموح
}; // نهاية الدالة

export const clearAttempts = (key: string) => attempts.delete(key); // بعد كلمة مرور صحيحة نمسح المحاولات

export const clearEmail = (email: string) => { // عندما يضع المدير كلمة جديدة نسمح للموظف بالدخول فورًا
  for (const key of attempts.keys()) if (key.endsWith(` ${email}`)) attempts.delete(key); // من كل الأجهزة
}; // نهاية الدالة
