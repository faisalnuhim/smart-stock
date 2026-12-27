import { useState, type FormEvent } from "react"; // أدوات React
import { LoaderCircle } from "lucide-react"; // أيقونة الانتظار
import Dialog from "./Dialog"; // اللوحة المنزلقة
import Field from "./Field"; // الحقل مع خطئه
import { apiRequest } from "../services/api"; // دالة الطلبات
import { formatQuantity } from "../services/format"; // عرض الأرقام
import { isWhole } from "../services/stock"; // فحص الوحدة
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول
import { UNIT_NAMES, type Product } from "../types"; // الأنواع المشتركة

interface Props { // ما يستقبله النموذج
  kind: "add" | "correct"; // إضافة بضاعة أو تصحيح الكمية
  product: Product; // المنتج
  onSaved: (quantity: number) => void; // تنفذ بعد الحفظ بالكمية الجديدة
  onCancel: () => void; // تنفذ عند الإلغاء
} // نهاية الواجهة

const StockForm = ({ kind, product, onSaved, onCancel }: Props) => { // نموذج تغيير الكمية
  const { token } = useAuth(); // أخذ التوكن
  const [quantity, setQuantity] = useState(""); // الكمية المكتوبة
  const [reason, setReason] = useState(""); // السبب
  const [errors, setErrors] = useState<{ quantity?: string; reason?: string; form?: string }>({}); // الأخطاء
  const [saving, setSaving] = useState(false); // هل الحفظ جاري
  const adding = kind === "add"; // هل هي إضافة
  const value = Number(quantity); // الكمية كرقم
  const valid = quantity !== "" && value >= 0 && (!adding || value > 0) && (!isWhole(product) || Number.isInteger(value)); // هل الرقم مقبول
  const after = Math.round((adding ? product.quantity + value : value) * 1000) / 1000; // الكمية بعد الحفظ

  const handleSubmit = async (e: FormEvent) => { // عند الضغط على حفظ
    e.preventDefault(); // منع تحديث الصفحة
    const found = { // فحص الحقول
      ...(valid ? {} : { quantity: isWhole(product) ? "اكتب رقمًا صحيحًا بدون كسور" : "اكتب رقمًا صحيحًا" }), // الكمية
      ...(adding || reason.trim() ? {} : { reason: "اكتب سبب التصحيح" }), // السبب مطلوب في التصحيح
    }; // نهاية الفحص
    setErrors(found); // عرض الأخطاء إن وجدت
    if (Object.keys(found).length > 0) return; // لا نرسل بيانات ناقصة
    setSaving(true); // بدأ الحفظ
    try { // نحاول الحفظ
      const result = await apiRequest<{ quantity: number }>(`/stock/${product.id}/${kind}`, token, "POST", { quantity: value, reason }); // إرسال التغيير
      onSaved(result.quantity); // إرجاع الكمية الجديدة للصفحة
    } catch (err) { // إذا صار خطأ
      setErrors({ form: (err as Error).message }); // عرض الخطأ
      setSaving(false); // السماح بالمحاولة مرة ثانية
    } // نهاية المحاولة
  }; // نهاية الدالة

  return ( // واجهة النموذج
    <Dialog kind="panel" title={adding ? "إضافة بضاعة" : "تصحيح الكمية"} onClose={saving ? () => {} : onCancel}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-body">
          <p><strong>{product.name}</strong>{product.specs && <small>{product.specs}</small>}<small>الكمية المسجلة: {formatQuantity(product.quantity)} {UNIT_NAMES[product.unit]}</small></p>
          <Field id="quantity" label={adding ? `الكمية التي وصلت (${UNIT_NAMES[product.unit]})` : `الكمية الفعلية بعد العد (${UNIT_NAMES[product.unit]})`} error={errors.quantity}>
            <input id="quantity" data-focus type="number" inputMode="decimal" min="0" step={isWhole(product) ? "1" : "0.001"} value={quantity} onChange={(e) => { setQuantity(e.target.value); setErrors({ ...errors, quantity: "" }); }} aria-invalid={Boolean(errors.quantity)} />
          </Field>
          <Field id="reason" label={adding ? "ملاحظة (اختياري)" : "السبب"} error={errors.reason}>
            <input id="reason" maxLength={200} placeholder={adding ? "مثل اسم المورد أو رقم فاتورته" : "مثل تلف أو خطأ في العد"} value={reason} onChange={(e) => { setReason(e.target.value); setErrors({ ...errors, reason: "" }); }} aria-invalid={Boolean(errors.reason)} />
          </Field>
          {valid && <p>الكمية بعد الحفظ: <b>{formatQuantity(after)} {UNIT_NAMES[product.unit]}</b></p>} {/* معاينة قبل الحفظ */}
        </div>
        <footer>
          {errors.form && <p className="error" role="alert">{errors.form}</p>} {/* خطأ عام */}
          <button type="submit" className="button primary" disabled={saving}>{saving && <LoaderCircle className="spin" size={18} aria-hidden="true" />}{saving ? "جاري الحفظ" : adding ? "إضافة للمخزون" : "حفظ التصحيح"}</button>
          <button type="button" className="button" onClick={onCancel} disabled={saving}>إلغاء</button>
        </footer>
      </form>
    </Dialog>
  ); // نهاية الواجهة
}; // نهاية المكون

export default StockForm; // تصدير المكون
