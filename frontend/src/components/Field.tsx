import type { ReactNode } from "react"; // نوع العناصر

interface Props { // ما يستقبله الحقل
  id: string; // رقم الحقل
  label: string; // عنوانه
  error?: string; // خطؤه إن وجد
  children: ReactNode; // خانة الكتابة أو القائمة
} // نهاية الواجهة

const Field = ({ id, label, error, children }: Props) => ( // حقل مع عنوانه وخطئه بجانبه
  <div className="field">
    <label htmlFor={id}>{label}</label>
    {children}
    {error && <p id={`${id}-error`} className="error">{error}</p>}
  </div>
); // نهاية المكون

export default Field; // تصدير المكون
