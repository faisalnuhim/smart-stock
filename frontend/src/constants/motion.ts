export const EASE = [0.23, 1, 0.32, 1] as const; // منحنى الحركة: يبدأ سريعًا ثم يهدأ

export const rowMotion = (index: number, animateLayout: boolean) => ({ // حركة صف الجدول: يظهر ثم يتحرك إلى مكانه
  layout: animateLayout ? ("position" as const) : false, // تحريك الصفوف عند الإضافة والحذف
  initial: { opacity: 0, y: 6 }, // قبل الظهور
  animate: { opacity: 1, y: 0 }, // بعد الظهور
  exit: { opacity: 0, transition: { duration: 0.15 } }, // عند الحذف
  transition: { duration: 0.22, ease: EASE, opacity: { duration: 0.2, delay: Math.min(index, 8) * 0.012 } }, // ظهور متتابع خفيف
}); // نهاية الدالة
