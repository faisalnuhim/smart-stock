import { useState } from "react"; // الحالة
import { LoaderCircle } from "lucide-react"; // أيقونة الانتظار
import Dialog from "./Dialog"; // النافذة

interface Props { // ما تستقبله نافذة التأكيد
  title: string; // السؤال
  note?: string; // التوضيح، والافتراضي تنبيه الحذف
  action: string; // نص زر التأكيد
  onConfirm: () => Promise<void>; // تنفذ عند التأكيد
  onClose: () => void; // تنفذ عند الإلغاء
} // نهاية الواجهة

const ConfirmDialog = ({ title, note = "لا يمكن التراجع عن الحذف.", action, onConfirm, onClose }: Props) => { // نافذة تأكيد الحذف
  const [busy, setBusy] = useState(false); // هل الحذف جاري
  const handleConfirm = () => { // عند الضغط على حذف
    setBusy(true); // منع الضغط مرتين
    onConfirm(); // تنفيذ الحذف، والصفحة تغلق النافذة بعده
  }; // نهاية الدالة

  return ( // واجهة النافذة
    <Dialog kind="confirm" title={title} onClose={busy ? () => {} : onClose}>
      <p>{note}</p>
      <div className="buttons">
        <button className="button danger" onClick={handleConfirm} disabled={busy}>{busy && <LoaderCircle className="spin" size={18} aria-hidden="true" />}{action}</button>
        <button className="button" data-focus onClick={onClose} disabled={busy}>إلغاء</button>
      </div>
    </Dialog>
  ); // نهاية الواجهة
}; // نهاية المكون

export default ConfirmDialog; // تصدير المكون
