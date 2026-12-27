import { useEffect, useState, type FormEvent } from "react"; // أدوات React
import { Link } from "react-router-dom"; // روابط التنقل
import { apiRequest } from "../services/api"; // دالة الطلبات
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول

interface Category { // بيانات التصنيف
  id: string; // الرقم المعرف
  name: string; // الاسم
} // نهاية الواجهة

const CategoriesPage = () => { // صفحة التصنيفات، للمدير فقط
  const { token } = useAuth(); // أخذ التوكن
  const [categories, setCategories] = useState<Category[]>([]); // قائمة التصنيفات
  const [name, setName] = useState(""); // الاسم المكتوب
  const [editingId, setEditingId] = useState<string | null>(null); // التصنيف الذي نعدله، أو null عند الإضافة
  const [error, setError] = useState(""); // رسالة الخطأ
  const [busy, setBusy] = useState(false); // هل فيه عملية جارية

  useEffect(() => { // عند فتح الصفحة
    apiRequest<Category[]>("/category", token) // طلب التصنيفات
      .then(setCategories) // حفظها في الحالة
      .catch((err: Error) => setError(err.message)); // عرض الخطأ
  }, [token]); // يعاد فقط إذا تغير التوكن

  const reset = () => { // الرجوع لوضع الإضافة
    setName(""); // تفريغ الحقل
    setEditingId(null); // إلغاء التعديل
  }; // نهاية الدالة

  const run = async (action: () => Promise<void>) => { // تنفيذ عملية مع عرض الخطأ إن وجد
    setError(""); // مسح الخطأ السابق
    setBusy(true); // بدأت العملية
    try { // نحاول التنفيذ
      await action(); // تنفيذ العملية
    } catch (err) { // إذا صار خطأ
      setError((err as Error).message); // عرض الخطأ
    } finally { // في كل الحالات
      setBusy(false); // انتهت العملية
    } // نهاية المحاولة
  }; // نهاية الدالة

  const handleSubmit = (e: FormEvent) => { // عند الضغط على زر الحفظ
    e.preventDefault(); // منع تحديث الصفحة
    run(async () => { // تنفيذ الحفظ
      if (editingId) { // إذا نعدل تصنيفًا موجودًا
        const updated = await apiRequest<Category>(`/category/${editingId}`, token, "PUT", { name }); // إرسال التعديل
        setCategories((current) => current.map((c) => (c.id === updated.id ? updated : c))); // تحديثه في القائمة
      } else { // إذا نضيف تصنيفًا جديدًا
        const created = await apiRequest<Category>("/category", token, "POST", { name }); // إرسال التصنيف
        setCategories((current) => [...current, created]); // إضافته للقائمة
      } // نهاية الشرط
      reset(); // تفريغ النموذج
    }); // نهاية التنفيذ
  }; // نهاية الدالة

  const handleEdit = (category: Category) => { // عند الضغط على تعديل
    setError(""); // مسح الخطأ السابق
    setEditingId(category.id); // تحديد التصنيف
    setName(category.name); // وضع اسمه في الحقل
  }; // نهاية الدالة

  const handleDelete = (category: Category) => { // عند الضغط على حذف
    if (!window.confirm(`هل تريد حذف التصنيف «${category.name}»؟`)) return; // التأكيد قبل الحذف
    run(async () => { // تنفيذ الحذف
      await apiRequest(`/category/${category.id}`, token, "DELETE"); // إرسال الحذف
      setCategories((current) => current.filter((c) => c.id !== category.id)); // إزالته من القائمة
      if (editingId === category.id) reset(); // إلغاء تعديله إن كان مفتوحًا
    }); // نهاية التنفيذ
  }; // نهاية الدالة

  return ( // واجهة الصفحة
    <div style={{ maxWidth: 640, margin: "0 auto", padding: 16 }}> {/* الحاوية */}
      <h1>التصنيفات</h1> {/* العنوان */}
      <Link to="/">الرجوع للرئيسية</Link> {/* رابط الرجوع */}

      <form onSubmit={handleSubmit} style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 12, margin: "24px 0" }}>
        <input placeholder="اسم التصنيف" maxLength={50} value={name} onChange={(e) => setName(e.target.value)} required />
        <button type="submit" disabled={busy}>{editingId ? "حفظ التعديل" : "إضافة"}</button> {/* زر الحفظ */}
        {editingId && <button type="button" onClick={reset}>إلغاء</button>} {/* يظهر أثناء التعديل فقط */}
      </form>
      {error && <p style={{ color: "tomato" }}>{error}</p>} {/* عرض الخطأ إن وجد */}

      {categories.length === 0 && <p>لا توجد تصنيفات</p>} {/* إذا القائمة فارغة */}
      {categories.map((category) => ( // سطر لكل تصنيف
        <div key={category.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: 8, borderBottom: "1px solid gray" }}>
          <span style={{ flex: 1, textAlign: "start" }}>{category.name}</span> {/* الاسم */}
          <button onClick={() => handleEdit(category)} disabled={busy}>تعديل</button> {/* زر التعديل */}
          <button onClick={() => handleDelete(category)} disabled={busy}>حذف</button> {/* زر الحذف */}
        </div>
      ))}
    </div> // نهاية الحاوية
  ); // نهاية الواجهة
}; // نهاية المكون

export default CategoriesPage; // تصدير الصفحة
