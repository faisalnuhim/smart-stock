import { useEffect, useState } from "react"; // أدوات React
import { AnimatePresence, motion } from "motion/react"; // مكتبة الحركة
import { KeyRound, Pencil, Plus, UserCheck, UserX } from "lucide-react"; // الأيقونات
import UserForm from "../components/UserForm"; // نموذج الحساب
import PasswordForm from "../components/PasswordForm"; // نموذج كلمة المرور
import ConfirmDialog from "../components/ConfirmDialog"; // نافذة التأكيد
import Skeleton from "../components/Skeleton"; // هيكل التحميل
import Notice from "../components/Notice"; // رسالة الخطأ
import { apiRequest } from "../services/api"; // دالة الطلبات
import { rowMotion } from "../constants/motion"; // حركة الصفوف
import { useAuth, type User } from "../context/Auth/AuthContext"; // بيانات الدخول ونوع المستخدم
import { useToast } from "../context/Toast/ToastContext"; // رسائل النجاح والخطأ

const UsersPage = () => { // صفحة المستخدمين، للمدير فقط
  const { token, user: me, login } = useAuth(); // التوكن وحسابي ودالة حفظه
  const showToast = useToast(); // إظهار الرسائل
  const [users, setUsers] = useState<User[]>([]); // قائمة المستخدمين
  const [loading, setLoading] = useState(true); // هل التحميل جاري
  const [error, setError] = useState(""); // خطأ التحميل
  const [attempt, setAttempt] = useState(0); // رقم محاولة التحميل
  const [adding, setAdding] = useState(false); // هل نموذج الإضافة مفتوح
  const [editing, setEditing] = useState<User | null>(null); // المستخدم الذي نعدل بياناته
  const [resetting, setResetting] = useState<User | null>(null); // الموظف الذي نغير كلمة مروره
  const [stopping, setStopping] = useState<User | null>(null); // الموظف الذي نؤكد إيقافه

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

  const handleEdited = (saved: User) => { // بعد تعديل الحساب
    setUsers((current) => current.map((u) => (u.id === saved.id ? saved : u))); // تحديثه في القائمة
    if (saved.id === me?.id) login(token!, saved); // إذا كان حسابي يتغير اسمي في القائمة
    setEditing(null); // إغلاق النموذج
    showToast("تم حفظ التعديل"); // رسالة نجاح
  }; // نهاية الدالة

  const handleActive = async (user: User, active: boolean) => { // إيقاف حساب أو تشغيله
    try { // نحاول التغيير
      const saved = await apiRequest<User>(`/user/${user.id}/active`, token, "PUT", { active }); // إرسال الحالة
      setUsers((current) => current.map((u) => (u.id === saved.id ? saved : u))); // تحديثه في القائمة
      showToast(active ? "تم تشغيل الحساب" : "تم إيقاف الحساب"); // رسالة نجاح
    } catch (err) { // إذا صار خطأ
      showToast((err as Error).message, true); // عرض الخطأ
    } // نهاية المحاولة
    setStopping(null); // إغلاق نافذة التأكيد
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
          <thead><tr><th>الاسم</th><th>الإيميل</th><th>الصلاحية</th><th className="actions"><span className="sr-only">إجراءات</span></th></tr></thead>
          <tbody>
            <AnimatePresence>
              {users.map((user, index) => ( // صف لكل مستخدم
                <motion.tr key={user.id} {...rowMotion(index, true)}>
                  <td className="name"><strong>{user.firstName} {user.lastName}</strong>{!user.active && <span className="tag">موقوف</span>}</td>
                  <td className="email"><bdi>{user.email}</bdi></td>
                  <td className="role">{user.role === "admin" ? "مدير" : "كاشير"}</td>
                  <td className="actions">
                    <button className="icon-button" onClick={() => setEditing(user)} aria-label={`تعديل حساب ${user.firstName} ${user.lastName}`} title="تعديل الاسم والإيميل"><Pencil size={17} /></button>
                    {user.id !== me?.id && ( // حسابي أغيره من زر المفتاح بجانب اسمي
                      <>
                        <button className="icon-button" onClick={() => setResetting(user)} aria-label={`كلمة مرور جديدة لـ ${user.firstName} ${user.lastName}`} title="كلمة مرور جديدة"><KeyRound size={17} /></button>
                        {user.active
                          ? <button className="icon-button" onClick={() => setStopping(user)} aria-label={`إيقاف حساب ${user.firstName} ${user.lastName}`} title="إيقاف الحساب"><UserX size={18} /></button>
                          : <button className="icon-button" onClick={() => handleActive(user, true)} aria-label={`تشغيل حساب ${user.firstName} ${user.lastName}`} title="تشغيل الحساب"><UserCheck size={18} /></button>}
                      </>
                    )}
                  </td>
                </motion.tr>
              ))}
            </AnimatePresence>
          </tbody>
        </table>
      )}

      <AnimatePresence> {/* النوافذ */}
        {adding && <UserForm key="add" onSaved={handleSaved} onCancel={() => setAdding(false)} />}
        {editing && <UserForm key="edit" user={editing} onSaved={handleEdited} onCancel={() => setEditing(null)} />}
        {resetting && <PasswordForm key="password" user={resetting} onClose={() => setResetting(null)} />}
        {stopping && <ConfirmDialog key="stop" title={`إيقاف حساب ${stopping.firstName} ${stopping.lastName}؟`} note="لن يستطيع الدخول أو البيع، وتبقى فواتيره السابقة. يمكنك تشغيل الحساب مرة ثانية." action="إيقاف الحساب" onConfirm={() => handleActive(stopping, false)} onClose={() => setStopping(null)} />}
      </AnimatePresence>
    </div> // نهاية الحاوية
  ); // نهاية الواجهة
}; // نهاية المكون

export default UsersPage; // تصدير الصفحة
