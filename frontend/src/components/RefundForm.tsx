import { useRef, useState, type FormEvent } from "react"; // أدوات React
import { LoaderCircle } from "lucide-react"; // أيقونة الانتظار
import Dialog from "./Dialog"; // اللوحة المنزلقة
import Field from "./Field"; // الحقل مع خطئه
import { apiRequest } from "../services/api"; // دالة الطلبات
import { formatMoney, formatQuantity, roundMoney } from "../services/format"; // عرض الأرقام
import { isWhole, newRequestId } from "../services/stock"; // فحص الوحدة ورقم الطلب
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول
import { UNIT_NAMES, type Sale } from "../types"; // الأنواع المشتركة

interface Props { // ما يستقبله النموذج
  sale: Sale; // الفاتورة
  onSaved: (sale: Sale) => void; // تنفذ بعد الإرجاع بالفاتورة الجديدة
  onCancel: () => void; // تنفذ عند الإلغاء
} // نهاية الواجهة

const RefundForm = ({ sale, onSaved, onCancel }: Props) => { // نموذج إرجاع منتجات من فاتورة
  const { token } = useAuth(); // أخذ التوكن
  const [quantities, setQuantities] = useState<Record<number, string>>({}); // الكمية المرتجعة لكل سطر
  const [reason, setReason] = useState(""); // السبب
  const [errors, setErrors] = useState<{ reason?: string; form?: string }>({}); // الأخطاء
  const [saving, setSaving] = useState(false); // هل الحفظ جاري
  const requestId = useRef(newRequestId()); // رقم الطلب

  const lines = sale.items.map((item, line) => { // أسطر الفاتورة مع ما يمكن إرجاعه
    const left = Math.round((item.quantity - item.returned) * 1000) / 1000; // المتبقي للإرجاع
    const written = quantities[line] ?? ""; // الكمية كما كتبت
    const quantity = Number(written); // الكمية كرقم
    const problem = quantity < 0 || quantity > left ? `المتبقي ${formatQuantity(left)}` : isWhole(item) && !Number.isInteger(quantity) ? "بدون كسور" : ""; // خطأ الكمية إن وجد
    const worth = (amount: number) => roundMoney((item.total * amount) / item.quantity); // قيمة كمية من السطر
    return { item, line, left, written, quantity, problem, total: problem ? 0 : roundMoney(worth(item.returned + quantity) - worth(item.returned)) }; // السطر كاملًا
  }); // نهاية الأسطر
  const chosen = lines.filter((line) => line.quantity > 0); // المنتجات المختارة
  const total = roundMoney(chosen.reduce((sum, line) => sum + line.total, 0)); // المبلغ الذي يرجع للعميل
  const setQuantity = (line: number, value: string) => { // تغيير كمية سطر
    requestId.current = newRequestId(); // اختيار مختلف يعني طلبًا جديدًا
    setQuantities((current) => ({ ...current, [line]: value })); // حفظ الكمية
  }; // نهاية الدالة

  const handleSubmit = async (e: FormEvent) => { // عند الضغط على إرجاع
    e.preventDefault(); // منع تحديث الصفحة
    if (!reason.trim()) { // السبب ناقص
      setErrors({ reason: "اكتب سبب الإرجاع" }); // عرض الخطأ
      return; // نوقف هنا
    } // نهاية الشرط
    setErrors({}); // مسح الأخطاء
    setSaving(true); // بدأ الحفظ
    try { // نحاول الإرجاع
      const body = { requestId: requestId.current, reason, items: chosen.map(({ line, quantity }) => ({ line, quantity })) }; // البيانات المرسلة
      onSaved(await apiRequest<Sale>(`/sale/${sale.id}/refund`, token, "POST", body)); // حفظ الإرجاع
    } catch (err) { // إذا صار خطأ
      setErrors({ form: (err as Error).message }); // عرض الخطأ
      setSaving(false); // السماح بالمحاولة مرة ثانية
    } // نهاية المحاولة
  }; // نهاية الدالة

  return ( // واجهة النموذج
    <Dialog kind="panel" title={`إرجاع من فاتورة ${sale.number}`} onClose={saving ? () => {} : onCancel}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-body">
          <ul className="refund-lines">
            {lines.map(({ item, line, left, written, problem }) => ( // سطر لكل منتج
              <li key={line}>
                <span><strong>{item.name}</strong>{item.specs && <small>{item.specs}</small>}{problem ? <small className="error">{problem}</small> : <small>{left === 0 ? "رجع كاملًا" : `المتبقي للإرجاع ${formatQuantity(left)} ${UNIT_NAMES[item.unit]}`}</small>}</span>
                {left > 0 && <input type="number" inputMode="decimal" min="0" max={left} step={isWhole(item) ? "1" : "0.001"} placeholder="0" aria-label={`الكمية المرتجعة من ${item.name}`} aria-invalid={Boolean(problem)} value={written} onChange={(e) => setQuantity(line, e.target.value)} />}
                {left > 0 && <button type="button" className="button" onClick={() => setQuantity(line, String(left))}>الكل</button>}
              </li>
            ))}
          </ul>
          <Field id="reason" label="سبب الإرجاع" error={errors.reason}>
            <input id="reason" maxLength={200} placeholder="مثل مقاس غير مناسب أو عيب في المنتج" value={reason} onChange={(e) => { setReason(e.target.value); setErrors({}); }} aria-invalid={Boolean(errors.reason)} />
          </Field>
        </div>
        <footer>
          {errors.form && <p className="error" role="alert">{errors.form}</p>} {/* خطأ عام */}
          <p className="refund-total"><span>يرجع للعميل {sale.payment === "cash" ? "نقدًا" : "عن طريق الشبكة"}</span><strong>{formatMoney(total)} ريال</strong></p>
          <button type="submit" className="button primary" disabled={saving || chosen.length === 0 || lines.some((line) => line.problem)}>{saving && <LoaderCircle className="spin" size={18} aria-hidden="true" />}{saving ? "جاري الحفظ" : "تأكيد الإرجاع"}</button>
          <button type="button" className="button" onClick={onCancel} disabled={saving}>إلغاء</button>
        </footer>
      </form>
    </Dialog>
  ); // نهاية الواجهة
}; // نهاية المكون

export default RefundForm; // تصدير المكون
