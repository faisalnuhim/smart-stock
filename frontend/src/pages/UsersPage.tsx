import { useEffect, useState } from "react"; // أدوات React
import { AnimatePresence, motion } from "motion/react"; // مكتبة الحركة
import { Plus } from "lucide-react"; // أيقونة الإضافة
import UserForm from "../components/UserForm"; // نموذج الحساب
import Skeleton from "../components/Skeleton"; // هيكل التحميل
import Notice from "../components/Notice"; // رسالة الخطأ
import { apiRequest } from "../services/api"; // دالة الطلبات
import { rowMotion } from "../constants/motion"; // حركة الصفوف
import { useAuth, type User } from "../context/Auth/AuthContext"; // بيانات الدخول ونوع المستخدم
import { useToast } from "../context/Toast/ToastContext"; // رسائل النجاح والخطأ

const UsersPage = () => { // صفحة المستخدمين، للمدير فقط
  const { token } = useAuth(); // أخذ التوكن
  const showToast = useToast(); // إظهار الرسائل
  const [users, setUsers] = useState<User[]>([]); // قائمة المستخدمين
  const [loading, setLoading] = useState(true); // هل التحميل جاري
  const [error, setError] = useState(""); // خطأ التحميل
  const [attempt, setAttempt] = useState(0); // رقم محاولة التحميل
  const [adding, setAdding] = useState(false); // هل نموذج الإضافة مفتوح

  useEffect(() => { // عند فتح الصفحة
    apiRequest<User[]>("/user", token) // طلب المستخدمين
      .then(setUsers) // حفظهم في الحالة
      .catch((err: Error) => setError(err.message)) // عرض الخطأ
      .finally(() => setLoading(false)); // انتهى التحميل
  }, [token, attempt]); // يعاد إذا تغير التوكن أو ضغط المستخدم إعادة المحاولة

  const retry = () => { // إعادة التحميل بعد الخطأ
    setError(""); // مسح الخطأ
    setLoading(true); // إظهار هيكل التحميل
    setAttempt((current) => current + 1); // محاولة جديدة
  }; // نهاية الدالة

  const handleSaved = (created: User) => { // بعد إضافة الحساب
    setUsers((current) => [...current, created]); // إضافته للقائمة
    setAdding(false); // إغلاق النموذج
    showToast("تمت إضافة الحساب"); // رسالة نجاح
  }; // نهاية الدالة

  return ( // واجهة الصفحة
    <div className="medium"> {/* الحاوية */}
      <header className="page-head">
        <h1>المستخدمون</h1>
        {!loading && !error && <span>{users.length}</span>}
        <button className="button primary" onClick={() => setAdding(true)}><Plus size={18} aria-hidden="true" />إضافة حساب</button> {/* زر الإضافة */}
      </header>

      {loading && <Skeleton />} {/* أثناء التحميل */}
      {error && <Notice text={error} action="إعادة المحاولة" onAction={retry} />} {/* خطأ التحميل */}

      {users.length > 0 && ( // جدول المستخدمين
        <table className="users">
          <thead><tr><th>الاسم</th><th>الإيميل</th><th>الصلاحية</th></tr></thead>
          <tbody>
            <AnimatePresence>
              {users.map((user, index) => ( // صف لكل مستخدم
                <motion.tr key={user.id} {...rowMotion(index, true)}>
                  <td className="name"><strong>{user.firstName} {user.lastName}</strong></td>
                  <td className="email"><bdi>{user.email}</bdi></td>
                  <td className="role">{user.role === "admin" ? "مدير" : "كاشير"}</td>
                </motion.tr>
              ))}
            </AnimatePresence>
          </tbody>
        </table>
      )}

      <AnimatePresence>{adding && <UserForm onSaved={handleSaved} onCancel={() => setAdding(false)} />}</AnimatePresence>
    </div> // نهاية الحاوية
  ); // نهاية الواجهة
}; // نهاية المكون

export default UsersPage; // تصدير الصفحة
