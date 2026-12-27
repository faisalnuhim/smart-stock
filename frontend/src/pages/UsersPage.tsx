import { useEffect, useState, type FormEvent } from "react"; // أدوات React
import { Link } from "react-router-dom"; // روابط التنقل
import { apiRequest } from "../services/api"; // دالة الطلبات
import { useAuth, type User } from "../context/Auth/AuthContext"; // بيانات الدخول ونوع المستخدم

const emptyForm = { firstName: "", lastName: "", email: "", password: "", role: "cashier" }; // نموذج فارغ

const UsersPage = () => { // صفحة المستخدمين، للمدير فقط
  const { token } = useAuth(); // أخذ التوكن
  const [users, setUsers] = useState<User[]>([]); // قائمة المستخدمين
  const [form, setForm] = useState(emptyForm); // بيانات النموذج
  const [error, setError] = useState(""); // رسالة الخطأ
  const [message, setMessage] = useState(""); // رسالة النجاح
  const [saving, setSaving] = useState(false); // هل الحفظ جاري

  useEffect(() => { // عند فتح الصفحة
    apiRequest<User[]>("/user", token) // طلب المستخدمين
      .then(setUsers) // حفظهم في الحالة
      .catch((err: Error) => setError(err.message)); // عرض الخطأ
  }, [token]); // يعاد فقط إذا تغير التوكن

  const change = (field: keyof typeof emptyForm, value: string) => // تحديث حقل واحد
    setForm((current) => ({ ...current, [field]: value })); // مع بقاء باقي الحقول

  const handleSubmit = async (e: FormEvent) => { // عند الضغط على إضافة
    e.preventDefault(); // منع تحديث الصفحة
    setError(""); // مسح الخطأ السابق
    setMessage(""); // مسح النجاح السابق
    setSaving(true); // بدأ الحفظ
    try { // نحاول الحفظ
      const created = await apiRequest<User>("/user", token, "POST", form); // إرسال الحساب الجديد
      setUsers((current) => [...current, created]); // إضافته للقائمة
      setForm(emptyForm); // تفريغ النموذج
      setMessage("تمت إضافة الحساب"); // رسالة نجاح
    } catch (err) { // إذا صار خطأ
      setError((err as Error).message); // عرض الخطأ
    } finally { // في كل الحالات
      setSaving(false); // انتهى الحفظ
    } // نهاية المحاولة
  }; // نهاية الدالة

  return ( // واجهة الصفحة
    <div style={{ maxWidth: 640, margin: "0 auto", padding: 16 }}> {/* الحاوية */}
      <h1>المستخدمون</h1> {/* العنوان */}
      <Link to="/">الرجوع للرئيسية</Link> {/* رابط الرجوع */}

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 320, margin: "24px auto" }}>
        <input placeholder="الاسم الأول" value={form.firstName} onChange={(e) => change("firstName", e.target.value)} required />
        <input placeholder="اسم العائلة" value={form.lastName} onChange={(e) => change("lastName", e.target.value)} required />
        <input type="email" placeholder="الإيميل" value={form.email} onChange={(e) => change("email", e.target.value)} required />
        <input type="password" placeholder="كلمة المرور (8 أحرف أو أكثر)" minLength={8} autoComplete="new-password" value={form.password} onChange={(e) => change("password", e.target.value)} required />
        <select aria-label="الصلاحية" value={form.role} onChange={(e) => change("role", e.target.value)}> {/* اختيار الصلاحية */}
          <option value="cashier">كاشير</option> {/* كاشير */}
          <option value="admin">مدير</option> {/* مدير */}
        </select> {/* نهاية الاختيار */}
        <button type="submit" disabled={saving}>{saving ? "جاري الحفظ..." : "إضافة حساب"}</button> {/* زر الإضافة */}
        {error && <p style={{ color: "tomato" }}>{error}</p>} {/* عرض الخطأ إن وجد */}
        {message && <p style={{ color: "lightgreen" }}>{message}</p>} {/* عرض النجاح إن وجد */}
      </form>

      <table style={{ width: "100%" }}> {/* جدول المستخدمين */}
        <thead><tr><th>الاسم</th><th>الإيميل</th><th>الصلاحية</th></tr></thead>
        <tbody>
          {users.map((user) => ( // صف لكل مستخدم
            <tr key={user.id}>
              <td>{user.firstName} {user.lastName}</td>
              <td>{user.email}</td>
              <td>{user.role === "admin" ? "مدير" : "كاشير"}</td>
            </tr>
          ))}
        </tbody>
      </table> {/* نهاية الجدول */}
    </div> // نهاية الحاوية
  ); // نهاية الواجهة
}; // نهاية المكون

export default UsersPage; // تصدير الصفحة
