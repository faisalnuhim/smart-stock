import { useState, type FormEvent } from "react"; // الحالة ونوع حدث النموذج
import { Navigate } from "react-router-dom"; // للتحويل بين الصفحات
import { apiRequest } from "../services/api"; // دالة الطلبات
import { useAuth, type User } from "../context/Auth/AuthContext"; // بيانات الدخول ونوع المستخدم

const LoginPage = () => { // صفحة الدخول
  const { token, login } = useAuth(); // التوكن ودالة الدخول
  const [email, setEmail] = useState(""); // الإيميل المكتوب
  const [password, setPassword] = useState(""); // كلمة المرور المكتوبة
  const [error, setError] = useState(""); // رسالة الخطأ
  const [loading, setLoading] = useState(false); // هل الطلب جاري

  const handleSubmit = async (e: FormEvent) => { // عند الضغط على زر الدخول
    e.preventDefault(); // منع تحديث الصفحة
    setError(""); // مسح الخطأ السابق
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
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 320, margin: "0 auto" }}>
      <h1>Smart Stock</h1>
      <h1>تسجيل الدخول</h1> {/* العنوان */}
      <input // حقل الإيميل
        type="email" // نوعه إيميل
        placeholder="الإيميل" // النص التوضيحي
        value={email} // قيمته من الحالة
        onChange={(e) => setEmail(e.target.value)} // تحديث الحالة عند الكتابة
        required // مطلوب
      />
      <input // حقل كلمة المرور
        type="password" // يخفي الحروف
        placeholder="كلمة المرور" // النص التوضيحي
        value={password} // قيمته من الحالة
        onChange={(e) => setPassword(e.target.value)} // تحديث الحالة عند الكتابة
        required // مطلوب
      />
      <button type="submit" disabled={loading}> {/* زر الإرسال */}
        {loading ? "جاري الدخول..." : "دخول"} {/* نص الزر */}
      </button> {/* نهاية الزر */}
      {error && <p style={{ color: "red" }}>{error}</p>} {/* عرض الخطأ إن وجد */}
    </form> // نهاية النموذج
  ); // نهاية الواجهة
}; // نهاية المكون

export default LoginPage; // تصدير الصفحة
