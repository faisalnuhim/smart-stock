import { useLayoutEffect, useRef, type ReactNode } from "react"; // أدوات React
import { motion } from "motion/react"; // مكتبة الحركة
import { X } from "lucide-react"; // أيقونة الإغلاق
import { EASE } from "../constants/motion"; // منحنى الحركة

interface Props { // ما تستقبله النافذة
  kind: "panel" | "menu" | "image" | "confirm" | "receipt" | "import"; // لوحة نموذج، أو قائمة الجوال، أو صورة مكبرة، أو تأكيد، أو فاتورة، أو استيراد
  title: string; // العنوان
  onClose: () => void; // تنفذ عند الإغلاق
  children: ReactNode; // المحتوى
} // نهاية الواجهة

const Dialog = ({ kind, title, onClose, children }: Props) => { // نافذة موحدة لكل الموقع
  const ref = useRef<HTMLDialogElement>(null); // عنصر النافذة

  useLayoutEffect(() => { // عند الفتح
    const dialog = ref.current!; // العنصر الحالي
    dialog.showModal(); // المتصفح يحصر لوحة المفاتيح داخل النافذة
    dialog.querySelector<HTMLElement>("[data-focus]")?.focus(); // البدء من العنصر الأهم
    return () => dialog.close(); // عند الإغلاق يرجع التركيز إلى الزر السابق
  }, []); // مرة واحدة

  const hidden = kind === "panel" ? { x: "-100%" } : kind === "menu" ? { x: "100%" } : { opacity: 0, scale: 0.97 }; // وضع البداية: من اليسار، أو من اليمين، أو من الوسط

  return ( // واجهة النافذة
    <dialog ref={ref} className="dialog" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}> {/* زر Esc يغلقها بحركة */}
      <motion.div className="overlay" onClick={kind === "panel" || kind === "import" ? undefined : onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} /> {/* الخلفية، ولا تغلق النموذج حتى لا تضيع الكتابة */}
      <motion.div className={`dialog-${kind}`} initial={hidden} animate={{ x: 0, opacity: 1, scale: 1 }} exit={{ ...hidden, transition: { duration: 0.18, ease: EASE } }} transition={{ duration: 0.28, ease: EASE }}>
        <header>
          <h2>{title}</h2>
          {kind !== "confirm" && <button type="button" className="icon-button" onClick={onClose} aria-label="إغلاق"><X size={20} /></button>}
        </header>
        {children}
      </motion.div>
    </dialog>
  ); // نهاية الواجهة
}; // نهاية المكون

export default Dialog; // تصدير المكون
