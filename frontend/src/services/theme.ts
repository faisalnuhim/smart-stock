const KEY = "theme"; // اسم الاختيار المحفوظ في المتصفح

const apply = (dark: boolean) => { // تغيير ألوان الموقع
  document.documentElement.dataset.theme = dark ? "dark" : "light"; // الألوان نفسها في index.css
  try { localStorage.setItem(KEY, dark ? "dark" : "light"); } catch { /* المتصفح يمنع الحفظ، يبقى الاختيار حتى إغلاق الصفحة */ } // حفظ الاختيار
}; // نهاية الدالة

export const toggleTheme = (button: HTMLElement) => { // التبديل مع دائرة تتوسع من مكان الزر
  const root = document.documentElement; // الصفحة كلها
  const dark = root.dataset.theme !== "dark"; // الوضع الجديد
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches; // هل الحركة موقوفة في الجهاز
  if (calm || !document.startViewTransition) return apply(dark); // بدون حركة، أو متصفح قديم
  const box = button.getBoundingClientRect(); // مكان الزر
  const x = box.left + box.width / 2; // مركز الدائرة أفقيًا
  const y = box.top + box.height / 2; // مركز الدائرة عموديًا
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)); // المسافة إلى أبعد زاوية
  const change = document.startViewTransition(() => apply(dark)); // المتصفح يصور الشكل القديم ثم يعرض الجديد فوقه
  change.ready.then(() => { // الصورتان جاهزتان
    root.animate( // توسيع الدائرة
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] }, // من الزر إلى كامل الشاشة
      { duration: 600, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: "::view-transition-new(root)" }, // على الشكل الجديد فقط
    ); // نهاية الحركة
  }).catch(() => {}); // ضغط الزر مرة ثانية بسرعة، الألوان تتغير بدون حركة
}; // نهاية الدالة
