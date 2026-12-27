import { useCallback, useRef, useState, type ReactNode } from "react"; // أدوات React
import { AnimatePresence, motion } from "motion/react"; // مكتبة الحركة
import { CircleAlert, CircleCheck } from "lucide-react"; // الأيقونات
import { EASE } from "../../constants/motion"; // منحنى الحركة
import { ToastContext } from "./ToastContext"; // الـ Context

interface Toast { // بيانات الرسالة
  id: number; // رقمها
  text: string; // نصها
  isError: boolean; // هل هي خطأ
} // نهاية الواجهة

const ToastProvider = ({ children }: { children: ReactNode }) => { // يعرض رسائل تنزلق ثم تختفي
  const [toasts, setToasts] = useState<Toast[]>([]); // الرسائل الظاهرة
  const lastId = useRef(0); // آخر رقم مستخدم

  const show = useCallback((text: string, isError = false) => { // إظهار رسالة
    const id = ++lastId.current; // رقم جديد
    setToasts((current) => [...current, { id, text, isError }]); // إضافتها
    setTimeout(() => setToasts((current) => current.filter((t) => t.id !== id)), isError ? 6000 : 3500); // إخفاؤها، والخطأ يبقى أطول
  }, []); // لا تتغير

  return ( // ما يعرضه المكون
    <ToastContext.Provider value={show}>
      {children} {/* باقي التطبيق */}
      <div className="toasts" aria-live="polite"> {/* مكان الرسائل */}
        <AnimatePresence>
          {toasts.map((toast) => ( // رسالة لكل عملية
            <motion.div key={toast.id} className="toast" layout initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: 0.22, ease: EASE }}>
              {toast.isError ? <CircleAlert size={18} aria-hidden="true" /> : <CircleCheck size={18} aria-hidden="true" />}
              {toast.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  ); // نهاية العرض
}; // نهاية المكون

export default ToastProvider; // تصدير المكون
