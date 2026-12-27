import { useEffect, useState } from "react"; // أدوات React
import { AnimatePresence, motion } from "motion/react"; // مكتبة الحركة
import { ArrowRight, ClipboardCheck, History, PackagePlus, Search } from "lucide-react"; // الأيقونات
import MovementList from "../components/MovementList"; // سجل الحركات
import Notice from "../components/Notice"; // رسالة القائمة الفارغة
import Skeleton from "../components/Skeleton"; // هيكل التحميل
import StockForm from "../components/StockForm"; // نموذج تغيير الكمية
import { apiRequest } from "../services/api"; // دالة الطلبات
import { formatQuantity } from "../services/format"; // عرض الأرقام
import { stockLabel } from "../services/stock"; // علامة المخزون
import { rowMotion } from "../constants/motion"; // حركة الصفوف
import { useLive } from "../context/Live/LiveContext"; // التحديث المباشر
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول
import { useToast } from "../context/Toast/ToastContext"; // رسائل النجاح والخطأ
import { UNIT_NAMES, type Product } from "../types"; // الأنواع المشتركة

const StockPage = () => { // صفحة المخزون، للمدير فقط
  const { token } = useAuth(); // أخذ التوكن
  const showToast = useToast(); // إظهار الرسائل
  const [products, setProducts] = useState<Product[]>([]); // المنتجات
  const [loading, setLoading] = useState(true); // هل التحميل جاري
  const [error, setError] = useState(""); // خطأ التحميل
  const [attempt, setAttempt] = useState(0); // رقم محاولة التحميل
  useLive(["products"], () => setAttempt((current) => current + 1)); // تحديث البيانات إذا تغيرت في أي جهاز
  const [search, setSearch] = useState(""); // نص البحث
  const [lowOnly, setLowOnly] = useState(false); // عرض المخزون المنخفض فقط
  const [form, setForm] = useState<{ kind: "add" | "correct"; product: Product } | null>(null); // النموذج المفتوح
  const [log, setLog] = useState<Product | "all" | null>(null); // السجل المفتوح: لمنتج واحد، أو all للكل، أو null لإغلاقه

  useEffect(() => { // عند فتح الصفحة
    apiRequest<Product[]>("/product", token) // طلب المنتجات
      .then((list) => { setProducts(list); setError(""); }) // حفظها في الحالة
      .catch((err: Error) => setError(err.message)) // عرض الخطأ
      .finally(() => setLoading(false)); // انتهى التحميل
  }, [token, attempt]); // يعاد إذا ضغط المستخدم إعادة المحاولة

  const retry = () => { // إعادة التحميل بعد الخطأ
    setError(""); // مسح الخطأ
    setLoading(true); // إظهار هيكل التحميل
    setAttempt((current) => current + 1); // محاولة جديدة
  }; // نهاية الدالة

  const text = search.trim().toLowerCase(); // نص البحث بشكل موحد
  const lowCount = products.filter(stockLabel).length; // عدد المنتجات منخفضة المخزون
  const visible = products.filter((product) => // المنتجات المطابقة
    (!lowOnly || stockLabel(product)) && // حسب المخزون
    `${product.name} ${product.specs} ${product.barcode}`.toLowerCase().includes(text)); // حسب الاسم أو المواصفات أو الباركود

  const handleSaved = (id: string, quantity: number) => { // بعد تغيير الكمية
    setProducts((current) => current.map((p) => (p.id === id ? { ...p, quantity } : p))); // تحديث الكمية في القائمة
    setForm(null); // إغلاق النموذج
    showToast("تم تحديث الكمية"); // رسالة نجاح
  }; // نهاية الدالة

  if (log) { // إذا السجل مفتوح نعرضه بدل القائمة
    return ( // واجهة السجل
      <>
        <header className="page-head">
          <button className="icon-button" onClick={() => setLog(null)} aria-label="الرجوع للمخزون" title="الرجوع للمخزون"><ArrowRight size={20} /></button>
          <h1>{log === "all" ? "سجل الحركات" : `سجل ${log.name}`}</h1>
          {log !== "all" && log.specs && <span>{log.specs}</span>}
        </header>
        <MovementList productId={log === "all" ? undefined : log.id} />
      </>
    ); // نهاية السجل
  } // نهاية الشرط

  return ( // واجهة الصفحة
    <>
      <header className="page-head">
        <h1>المخزون</h1>
        {!loading && !error && <span>{products.length}</span>}
        <button className="button" onClick={() => setLog("all")}><History size={18} aria-hidden="true" />سجل الحركات</button>
      </header>

      <div className="tools"> {/* البحث والتصفية */}
        <label className="search"><Search size={18} aria-hidden="true" /><input type="search" aria-label="بحث" placeholder="ابحث بالاسم أو الباركود" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        {(lowCount > 0 || lowOnly) && <button className="button low-filter" aria-pressed={lowOnly} onClick={() => setLowOnly(!lowOnly)}>المخزون المنخفض <b>{lowCount}</b></button>}
      </div>

      {loading && <Skeleton />} {/* أثناء التحميل */}
      {error && <Notice text={error} action="إعادة المحاولة" onAction={retry} />} {/* خطأ التحميل */}
      {!loading && !error && visible.length === 0 && <Notice text={products.length ? "لا توجد نتائج مطابقة" : "أضف المنتجات أولًا من صفحة المنتجات"} />}

      {visible.length > 0 && ( // جدول الكميات
        <table className="stock">
          <thead><tr><th>المنتج</th><th>المتوفر</th><th>حد التنبيه</th><th className="actions"><span className="sr-only">إجراءات</span></th></tr></thead>
          <tbody>
            {visible.map((product, index) => ( // صف لكل منتج
              <motion.tr key={product.id} {...rowMotion(index, false)}>
                <td className="name"><strong>{product.name}</strong>{product.specs && <small>{product.specs}</small>}</td>
                <td className="quantity">
                  <span><b>{formatQuantity(product.quantity)}</b> {UNIT_NAMES[product.unit]}</span>
                  {stockLabel(product) && <span className={product.quantity === 0 ? "low out" : "low"}>{stockLabel(product)}</span>}
                </td>
                <td className="min">{formatQuantity(product.minQuantity)}</td>
                <td className="actions">
                  <button className="button" onClick={() => setForm({ kind: "add", product })}><PackagePlus size={18} aria-hidden="true" />إضافة</button>
                  <button className="icon-button" onClick={() => setForm({ kind: "correct", product })} aria-label={`تصحيح كمية ${product.name}`} title="تصحيح الكمية"><ClipboardCheck size={18} /></button>
                  <button className="icon-button" onClick={() => setLog(product)} aria-label={`سجل ${product.name}`} title="سجل المنتج"><History size={18} /></button>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      )}

      <AnimatePresence>{form && <StockForm kind={form.kind} product={products.find((p) => p.id === form.product.id) ?? form.product} onSaved={(quantity) => handleSaved(form.product.id, quantity)} onCancel={() => setForm(null)} />}</AnimatePresence>
    </>
  ); // نهاية الواجهة
}; // نهاية المكون

export default StockPage; // تصدير الصفحة
