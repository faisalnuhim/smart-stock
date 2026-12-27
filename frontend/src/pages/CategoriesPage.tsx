import { useEffect, useState, type FormEvent } from "react"; // أدوات React
import { AnimatePresence, motion } from "motion/react"; // مكتبة الحركة
import { Pencil, Plus, Trash2 } from "lucide-react"; // الأيقونات
import ConfirmDialog from "../components/ConfirmDialog"; // نافذة التأكيد
import Field from "../components/Field"; // الحقل مع خطئه
import Skeleton from "../components/Skeleton"; // هيكل التحميل
import Notice from "../components/Notice"; // رسالة القائمة الفارغة
import { apiRequest } from "../services/api"; // دالة الطلبات
import { rowMotion } from "../constants/motion"; // حركة الصفوف
import { useLive } from "../context/Live/LiveContext"; // التحديث المباشر
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول
import { useToast } from "../context/Toast/ToastContext"; // رسائل النجاح والخطأ
import type { Category } from "../types"; // نوع التصنيف

const CategoriesPage = () => { // صفحة التصنيفات، للمدير فقط
  const { token } = useAuth(); // أخذ التوكن
  const showToast = useToast(); // إظهار الرسائل
  const [categories, setCategories] = useState<Category[]>([]); // قائمة التصنيفات
  const [loading, setLoading] = useState(true); // هل التحميل جاري
  const [loadError, setLoadError] = useState(""); // خطأ التحميل
  const [attempt, setAttempt] = useState(0); // رقم محاولة التحميل
  useLive(["products"], () => setAttempt((current) => current + 1)); // تحديث البيانات إذا تغيرت في أي جهاز
  const [name, setName] = useState(""); // اسم التصنيف الجديد
  const [editing, setEditing] = useState<Category | null>(null); // التصنيف الذي نعدله مع اسمه المكتوب
  const [deleting, setDeleting] = useState<Category | null>(null); // التصنيف الذي نؤكد حذفه
  const [error, setError] = useState(""); // خطأ الحقل المفتوح
  const [busy, setBusy] = useState(false); // هل فيه عملية جارية

  useEffect(() => { // عند فتح الصفحة
    apiRequest<Category[]>("/category", token) // طلب التصنيفات
      .then((list) => { setCategories(list); setLoadError(""); }) // حفظها في الحالة
      .catch((err: Error) => setLoadError(err.message)) // عرض الخطأ
      .finally(() => setLoading(false)); // انتهى التحميل
  }, [token, attempt]); // يعاد إذا تغير التوكن أو ضغط المستخدم إعادة المحاولة

  const retry = () => { // إعادة التحميل بعد الخطأ
    setLoadError(""); // مسح الخطأ
    setLoading(true); // إظهار هيكل التحميل
    setAttempt((current) => current + 1); // محاولة جديدة
  }; // نهاية الدالة

  const openEdit = (category: Category | null) => { // فتح التعديل داخل السطر، أو null لإغلاقه
    setError(""); // مسح الخطأ السابق
    setEditing(category); // تحديد التصنيف
  }; // نهاية الدالة

  const handleSubmit = async (e: FormEvent) => { // عند الضغط على إضافة أو حفظ
    e.preventDefault(); // منع تحديث الصفحة
    if (!(editing ? editing.name : name).trim()) return setError("اكتب اسم التصنيف"); // الاسم ناقص
    setError(""); // مسح الخطأ السابق
    setBusy(true); // بدأت العملية
    try { // نحاول الحفظ
      if (editing) { // إذا نعدل تصنيفًا موجودًا
        const updated = await apiRequest<Category>(`/category/${editing.id}`, token, "PUT", { name: editing.name }); // إرسال التعديل
        setCategories((current) => current.map((c) => (c.id === updated.id ? updated : c))); // تحديثه في القائمة
        setEditing(null); // إغلاق التعديل
        showToast("تم حفظ التعديل"); // رسالة نجاح
      } else { // إذا نضيف تصنيفًا جديدًا
        const created = await apiRequest<Category>("/category", token, "POST", { name }); // إرسال التصنيف
        setCategories((current) => [...current, created]); // إضافته للقائمة
        setName(""); // تفريغ الحقل
        showToast("تمت إضافة التصنيف"); // رسالة نجاح
      } // نهاية الشرط
    } catch (err) { // إذا صار خطأ
      setError((err as Error).message); // عرض الخطأ بجانب الحقل
    } finally { // في كل الحالات
      setBusy(false); // انتهت العملية
    } // نهاية المحاولة
  }; // نهاية الدالة

  const handleDelete = async (category: Category) => { // بعد تأكيد الحذف
    try { // نحاول الحذف
      await apiRequest(`/category/${category.id}`, token, "DELETE"); // إرسال الحذف
      setCategories((current) => current.filter((c) => c.id !== category.id)); // إزالته من القائمة
      showToast("تم حذف التصنيف"); // رسالة نجاح
    } catch (err) { // إذا صار خطأ
      showToast((err as Error).message, true); // عرض الخطأ
    } // نهاية المحاولة
    setDeleting(null); // إغلاق نافذة التأكيد
  }; // نهاية الدالة

  const addError = editing ? "" : error; // خطأ حقل الإضافة

  return ( // واجهة الصفحة
    <div className="narrow"> {/* الحاوية */}
      <header className="page-head"><h1>التصنيفات</h1>{!loading && !loadError && <span>{categories.length}</span>}</header>

      <form className="inline-form" onSubmit={handleSubmit} noValidate> {/* إضافة تصنيف */}
        <Field id="new-category" label="تصنيف جديد" error={addError}>
          <input id="new-category" maxLength={50} value={name} aria-invalid={Boolean(addError)} aria-describedby={addError ? "new-category-error" : undefined} onFocus={() => editing && openEdit(null)} onChange={(e) => { setName(e.target.value); setError(""); }} />
        </Field>
        <button type="submit" className="button primary" disabled={busy}><Plus size={18} aria-hidden="true" />إضافة</button>
      </form>

      {loading && <Skeleton />} {/* أثناء التحميل */}
      {loadError && <Notice text={loadError} action="إعادة المحاولة" onAction={retry} />} {/* خطأ التحميل */}
      {!loading && !loadError && categories.length === 0 && <Notice text="لا توجد تصنيفات" />} {/* إذا القائمة فارغة */}

      <ul className="rows"> {/* قائمة التصنيفات */}
        <AnimatePresence>
          {categories.map((category, index) => ( // سطر لكل تصنيف
            <motion.li key={category.id} {...rowMotion(index, true)}>
              {editing?.id === category.id ? ( // التعديل داخل السطر
                <form className="inline-form" onSubmit={handleSubmit} onKeyDown={(e) => e.key === "Escape" && openEdit(null)} noValidate>
                  <Field id="edit-category" label="اسم التصنيف" error={error}>
                    <input id="edit-category" autoFocus maxLength={50} value={editing.name} aria-invalid={Boolean(error)} aria-describedby={error ? "edit-category-error" : undefined} onChange={(e) => { setEditing({ ...editing, name: e.target.value }); setError(""); }} />
                  </Field>
                  <button type="submit" className="button primary" disabled={busy}>حفظ</button>
                  <button type="button" className="button" onClick={() => openEdit(null)}>إلغاء</button>
                </form>
              ) : ( // العرض العادي
                <>
                  <span>{category.name}</span> {/* الاسم */}
                  <button className="icon-button" onClick={() => openEdit(category)} disabled={busy} aria-label={`تعديل ${category.name}`} title="تعديل"><Pencil size={17} /></button>
                  <button className="icon-button" onClick={() => setDeleting(category)} disabled={busy} aria-label={`حذف ${category.name}`} title="حذف"><Trash2 size={17} /></button>
                </>
              )}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      <AnimatePresence>
        {deleting && <ConfirmDialog title={`حذف التصنيف «${deleting.name}»؟`} action="حذف التصنيف" onConfirm={() => handleDelete(deleting)} onClose={() => setDeleting(null)} />}
      </AnimatePresence>
    </div> // نهاية الحاوية
  ); // نهاية الواجهة
}; // نهاية المكون

export default CategoriesPage; // تصدير الصفحة
