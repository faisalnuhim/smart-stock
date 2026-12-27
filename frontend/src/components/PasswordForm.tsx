import { useState, type ChangeEvent, type FormEvent } from "react"; // أدوات React
import { LoaderCircle } from "lucide-react"; // أيقونة الانتظار
import Dialog from "./Dialog"; // اللوحة المنزلقة
import Field from "./Field"; // الحقل مع خطئه
import { apiRequest } from "../services/api"; // دالة الطلبات
import { useAuth, type User } from "../context/Auth/AuthContext"; // بيانات الدخول ونوع المستخدم
import { useToast } from "../context/Toast/ToastContext"; // رسائل النجاح والخطأ

interface Props { // ما يستقبله النموذج
  user?: User; // الموظف الذي يغير المدير كلمته، وبدونه يغير المستخدم كلمته هو
  onClose: () => void; // تنفذ بعد الحفظ أو الإلغاء
} // نهاية الواجهة

const PasswordForm = ({ user, onClose }: Props) => { // نموذج تغيير كلمة المرور
  const { token, login } = useAuth(); // التوكن ودالة حفظ الدخول
  const showToast = useToast(); // إظهار الرسائل
  const [form, setForm] = useState({ current: "", password: "", repeat: "" }); // بيانات النموذج
  const [errors, setErrors] = useState<Record<string, string>>({}); // رسالة خطأ لكل حقل
  const [saving, setSaving] = useState(false); // هل الحفظ جاري

  const bind = (field: keyof typeof form) => ({ // ربط الحقل بالحالة
    id: field, // رقم الحقل
    type: "password", // يخفي الحروف
    dir: "ltr", // الكتابة من اليسار
    value: form[field], // القيمة الحالية
    "aria-invalid": Boolean(errors[field]), // هل فيه خطأ
    "aria-describedby": errors[field] ? `${field}-error` : undefined, // ربطه برسالة الخطأ
    onChange: (e: ChangeEvent<HTMLInputElement>) => { // عند الكتابة
      setForm((current) => ({ ...current, [field]: e.target.value })); // تحديث الحقل فقط
      setErrors((current) => ({ ...current, [field]: "", form: "" })); // إخفاء خطئه
    }, // نهاية الكتابة
  }); // نهاية الدالة

  const handleSubmit = async (e: FormEvent) => { // عند الضغط على حفظ
    e.preventDefault(); // منع تحديث الصفحة
    const found: Record<string, string> = {}; // الأخطاء الموجودة
    if (!user && !form.current) found.current = "اكتب كلمة المرور الحالية"; // الحالية ناقصة
    if (form.password.length < 8) found.password = "كلمة المرور 8 أحرف أو أكثر"; // قصيرة
    if (form.repeat !== form.password) found.repeat = "الكلمتان غير متطابقتين"; // خطأ في الكتابة
    setErrors(found); // عرض الأخطاء إن وجدت
    if (Object.keys(found).length > 0) return; // لا نرسل بيانات ناقصة
    setSaving(true); // بدأ الحفظ
    try { // نحاول الحفظ
      if (user) { // المدير يغير كلمة موظف
        await apiRequest(`/user/${user.id}/password`, token, "PUT", { password: form.password }); // إرسال الكلمة الجديدة
      } else { // المستخدم يغير كلمته
        const data = await apiRequest<{ token: string; user: User }>("/user/me/password", token, "PUT", { current: form.current, password: form.password }); // إرسال الكلمتين
        login(data.token, data.user); // حفظ التوكن الجديد حتى يبقى داخلًا
      } // نهاية الشرط
      showToast("تم تغيير كلمة المرور"); // رسالة نجاح
      onClose(); // إغلاق النموذج
    } catch (err) { // إذا صار خطأ
      const message = (err as Error).message; // نص الخطأ
      setErrors({ [message.includes("الحالية") ? "current" : "form"]: message }); // عرضه في مكانه
      setSaving(false); // السماح بالمحاولة مرة ثانية
    } // نهاية المحاولة
  }; // نهاية الدالة

  return ( // واجهة النموذج
    <Dialog kind="panel" title={user ? "كلمة مرور جديدة" : "تغيير كلمة المرور"} onClose={saving ? () => {} : onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-body">
          {user && <p><strong>{user.firstName} {user.lastName}</strong><small>سيخرج من حسابه في كل الأجهزة، ويدخل بالكلمة الجديدة.</small></p>}
          {!user && <Field id="current" label="كلمة المرور الحالية" error={errors.current}><input data-focus autoComplete="current-password" {...bind("current")} /></Field>}
          <Field id="password" label="كلمة المرور الجديدة (8 أحرف أو أكثر)" error={errors.password}><input data-focus autoComplete="new-password" {...bind("password")} /></Field>
          <Field id="repeat" label="أعد كتابة الكلمة الجديدة" error={errors.repeat}><input autoComplete="new-password" {...bind("repeat")} /></Field>
        </div>
        <footer>
          {errors.form && <p className="error" role="alert">{errors.form}</p>} {/* خطأ عام */}
          <button type="submit" className="button primary" disabled={saving}>{saving && <LoaderCircle className="spin" size={18} aria-hidden="true" />}{saving ? "جاري الحفظ" : "حفظ كلمة المرور"}</button>
          <button type="button" className="button" onClick={onClose} disabled={saving}>إلغاء</button>
        </footer>
      </form>
    </Dialog>
  ); // نهاية الواجهة
}; // نهاية المكون

export default PasswordForm; // تصدير المكون
