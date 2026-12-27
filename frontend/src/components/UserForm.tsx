import { useState, type ChangeEvent, type FormEvent } from "react"; // أدوات React
import { LoaderCircle } from "lucide-react"; // أيقونة الانتظار
import Dialog from "./Dialog"; // اللوحة المنزلقة
import Field from "./Field"; // الحقل مع خطئه
import { apiRequest } from "../services/api"; // دالة الطلبات
import { useAuth, type User } from "../context/Auth/AuthContext"; // بيانات الدخول ونوع المستخدم

const emptyForm = { firstName: "", lastName: "", email: "", password: "", role: "cashier" }; // نموذج فارغ

const UserForm = ({ user, onSaved, onCancel }: { user?: User; onSaved: (user: User) => void; onCancel: () => void }) => { // نموذج إضافة حساب، أو تعديله إذا وصل مستخدم
  const { token } = useAuth(); // أخذ التوكن
  const [form, setForm] = useState(user ? { ...emptyForm, firstName: user.firstName, lastName: user.lastName, email: user.email } : emptyForm); // بيانات النموذج، تبدأ من المستخدم أو فارغة
  const [errors, setErrors] = useState<Record<string, string>>({}); // رسالة خطأ لكل حقل
  const [saving, setSaving] = useState(false); // هل الحفظ جاري

  const bind = (field: keyof typeof emptyForm) => ({ // ربط الحقل بالحالة
    id: field, // رقم الحقل
    value: form[field], // القيمة الحالية
    "aria-invalid": Boolean(errors[field]), // هل فيه خطأ
    "aria-describedby": errors[field] ? `${field}-error` : undefined, // ربطه برسالة الخطأ
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { // عند الكتابة
      setForm((current) => ({ ...current, [field]: e.target.value })); // تحديث الحقل فقط
      setErrors((current) => ({ ...current, [field]: "", form: "" })); // إخفاء خطئه
    }, // نهاية الكتابة
  }); // نهاية الدالة

  const showErrors = (found: Record<string, string>) => { // عرض الأخطاء والانتقال إلى أولها
    setErrors(found); // حفظ الأخطاء
    const first = Object.keys(form).find((field) => found[field]); // أول حقل فيه خطأ
    if (first) document.getElementById(first)?.focus(); // الانتقال إليه
  }; // نهاية الدالة

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => { // عند الضغط على إضافة
    e.preventDefault(); // منع تحديث الصفحة
    const found: Record<string, string> = {}; // الأخطاء الموجودة
    if (!form.firstName.trim()) found.firstName = "اكتب الاسم الأول"; // الاسم ناقص
    if (!form.lastName.trim()) found.lastName = "اكتب اسم العائلة"; // العائلة ناقصة
    if (!form.email || !e.currentTarget.querySelector<HTMLInputElement>("#email")!.checkValidity()) found.email = "اكتب إيميلًا صحيحًا، مثل name@example.com"; // الإيميل ناقص أو غير صحيح
    if (!user && form.password.length < 8) found.password = "كلمة المرور 8 أحرف أو أكثر"; // كلمة المرور قصيرة
    showErrors(found); // عرض الأخطاء إن وجدت
    if (Object.keys(found).length > 0) return; // لا نرسل بيانات ناقصة
    setSaving(true); // بدأ الحفظ
    try { // نحاول الحفظ
      onSaved(await apiRequest<User>(user ? `/user/${user.id}` : "/user", token, user ? "PUT" : "POST", form)); // تعديل أو إضافة
    } catch (err) { // إذا صار خطأ
      const message = (err as Error).message; // نص الخطأ
      showErrors({ [message.includes("الإيميل") ? "email" : message.includes("كلمة المرور") ? "password" : "form"]: message }); // عرضه بجانب حقله
      setSaving(false); // السماح بالمحاولة مرة ثانية
    } // نهاية المحاولة
  }; // نهاية الدالة

  return ( // واجهة النموذج
    <Dialog kind="panel" title={user ? "تعديل الحساب" : "حساب جديد"} onClose={saving ? () => {} : onCancel}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-body">
          <div className="pair">
            <Field id="firstName" label="الاسم الأول" error={errors.firstName}><input data-focus {...bind("firstName")} /></Field>
            <Field id="lastName" label="اسم العائلة" error={errors.lastName}><input {...bind("lastName")} /></Field>
          </div>
          <Field id="email" label="الإيميل" error={errors.email}><input type="email" dir="ltr" autoComplete="off" {...bind("email")} /></Field>
          {!user && <Field id="password" label="كلمة المرور (8 أحرف أو أكثر)" error={errors.password}><input type="password" dir="ltr" autoComplete="new-password" {...bind("password")} /></Field>} {/* عند الإضافة فقط، وللتعديل زر المفتاح */}
          {!user && <Field id="role" label="الصلاحية">
            <select {...bind("role")}> {/* اختيار الصلاحية */}
              <option value="cashier">كاشير</option> {/* كاشير */}
              <option value="admin">مدير</option> {/* مدير */}
            </select>
          </Field>}
        </div>
        <footer>
          {errors.form && <p className="error" role="alert">{errors.form}</p>} {/* خطأ عام مثل انقطاع الاتصال */}
          <button type="submit" className="button primary" disabled={saving}>{saving && <LoaderCircle className="spin" size={18} aria-hidden="true" />}{saving ? "جاري الحفظ" : user ? "حفظ التعديل" : "إضافة الحساب"}</button> {/* زر الإضافة */}
          <button type="button" className="button" onClick={onCancel} disabled={saving}>إلغاء</button> {/* زر الإلغاء */}
        </footer>
      </form>
    </Dialog>
  ); // نهاية الواجهة
}; // نهاية المكون

export default UserForm; // تصدير المكون
