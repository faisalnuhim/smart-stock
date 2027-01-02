import { useState, type FormEvent } from "react"; // الحالة ونوع حدث النموذج
import { Navigate } from "react-router-dom"; // للتحويل بين الصفحات
import { motion } from "motion/react"; // مكتبة الحركة
import { LoaderCircle } from "lucide-react"; // أيقونة الانتظار
import Field from "../components/Field"; // الحقل مع خطئه
import ThemeButton from "../components/ThemeButton"; // زر الوضع الداكن
import { apiRequest } from "../services/api"; // دالة الطلبات
import { EASE } from "../constants/motion"; // منحنى الحركة
import { useAuth, type User } from "../context/Auth/AuthContext"; // بيانات الدخول ونوع المستخدم

const LoginPage = () => { // صفحة الدخول
  const { token, login } = useAuth(); // التوكن ودالة الدخول
  const [email, setEmail] = useState(""); // الإيميل المكتوب
  const [password, setPassword] = useState(""); // كلمة المرور المكتوبة
  const [error, setError] = useState(""); // رسالة الخطأ
  const [submitted, setSubmitted] = useState(false); // هل ضغط زر الدخول، لإظهار الحقول الناقصة
  const [loading, setLoading] = useState(false); // هل الطلب جاري
  const emailError = submitted && !email ? "اكتب الإيميل" : ""; // خطأ الإيميل
  const passwordError = submitted && !password ? "اكتب كلمة المرور" : ""; // خطأ كلمة المرور

  const handleSubmit = async (e: FormEvent) => { // عند الضغط على زر الدخول
    e.preventDefault(); // منع تحديث الصفحة
    setError(""); // مسح الخطأ السابق
    setSubmitted(true); // إظهار الحقول الناقصة
    if (!email || !password) return document.getElementById(email ? "password" : "email")?.focus(); // الانتقال إلى الحقل الناقص
    setLoading(true); // بدأ التحميل
    try { // نحاول الاتصال
      const data = await apiRequest<{ token: string; user: User }>("/user/login", null, "POST", { email, password }); // طلب الدخول
      login(data.token, data.user); // حفظ التوكن والمستخدم
    } catch (err) { // إذا صار خطأ
      setError((err as Error).message); // عرض رسالة الخطأ
    } finally { // في كل الحالات
      setLoading(false); // انتهى التحميل
    } // نهاية المحاولة
  }; // نهاية الدالة

  if (token) return <Navigate to="/" replace />; // إذا مسجل دخول يروح للرئيسية

  return ( // واجهة الصفحة
    <div className="login">
      <header><p>سمارت ستوك</p><span>نظام المخزون ونقطة البيع</span></header> {/* اسم النظام */}
      <main>
        <ThemeButton />
        <motion.form onSubmit={handleSubmit} noValidate initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.26, ease: EASE }}>
          <h1>تسجيل الدخول</h1> {/* العنوان */}
          <Field id="email" label="الإيميل" error={emailError}>
            <input id="email" type="email" dir="ltr" autoComplete="username" value={email} aria-invalid={Boolean(emailError)} aria-describedby={emailError ? "email-error" : undefined} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field id="password" label="كلمة المرور" error={passwordError}>
            <input id="password" type="password" dir="ltr" autoComplete="current-password" value={password} aria-invalid={Boolean(passwordError)} aria-describedby={passwordError ? "password-error" : undefined} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {error && <p className="error" role="alert">{error}</p>} {/* عرض الخطأ إن وجد */}
          <button type="submit" className="button primary" disabled={loading}> {/* زر الإرسال */}
            {loading && <LoaderCircle className="spin" size={18} aria-hidden="true" />}{loading ? "جاري الدخول" : "دخول"} {/* نص الزر */}
          </button> {/* نهاية الزر */}
        </motion.form>
      </main>
    </div>
  ); // نهاية الواجهة
}; // نهاية المكون

export default LoginPage; // تصدير الصفحة
