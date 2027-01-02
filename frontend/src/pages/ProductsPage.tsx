import { useEffect, useState } from "react"; // أدوات React
import { useNavigate } from "react-router-dom"; // للانتقال إلى التصنيفات
import { AnimatePresence, motion } from "motion/react"; // مكتبة الحركة
import { ArrowDown, ArrowUp, Pencil, Plus, Search, Trash2, FileSpreadsheet } from "lucide-react"; // الأيقونات
import ImportDialog from "../components/ImportDialog"; // الاستيراد من إكسل
import ProductForm from "../components/ProductForm"; // نموذج المنتج
import ProductImage from "../components/ProductImage"; // صورة المنتج
import ConfirmDialog from "../components/ConfirmDialog"; // نافذة التأكيد
import Dialog from "../components/Dialog"; // النافذة، لتكبير الصورة
import Skeleton from "../components/Skeleton"; // هيكل التحميل
import Notice from "../components/Notice"; // رسالة القائمة الفارغة
import { apiRequest } from "../services/api"; // دالة الطلبات
import { formatMoney, formatQuantity } from "../services/format"; // عرض الأرقام
import { stockLabel } from "../services/stock"; // علامة المخزون
import { BASE_URL } from "../constants/baseUrl"; // رابط الباك اند
import { rowMotion } from "../constants/motion"; // حركة الصفوف
import { useLive } from "../context/Live/LiveContext"; // التحديث المباشر
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول
import { useToast } from "../context/Toast/ToastContext"; // رسائل النجاح والخطأ
import { UNIT_NAMES, type Category, type Product } from "../types"; // الأنواع المشتركة

type SortKey = "name" | "categoryName" | "cost" | "price" | "quantity"; // الأعمدة التي يمكن الترتيب بها

const ProductsPage = () => { // صفحة المنتجات: المدير يعدل، والكاشير يشاهد
  const { token, user } = useAuth(); // التوكن والمستخدم
  const isAdmin = user?.role === "admin"; // هل هو مدير
  const showToast = useToast(); // إظهار الرسائل
  const navigate = useNavigate(); // الانتقال بين الصفحات
  const [products, setProducts] = useState<Product[]>([]); // قائمة المنتجات
  const [categories, setCategories] = useState<Category[]>([]); // قائمة التصنيفات
  const [loading, setLoading] = useState(true); // هل التحميل جاري
  const [error, setError] = useState(""); // خطأ التحميل
  const [attempt, setAttempt] = useState(0); // رقم محاولة التحميل
  useLive(["products"], () => setAttempt((current) => current + 1)); // تحديث البيانات إذا تغيرت في أي جهاز
  const [search, setSearch] = useState(""); // نص البحث
  const [categoryId, setCategoryId] = useState(""); // التصنيف المختار للتصفية
  const [lowOnly, setLowOnly] = useState(false); // عرض المخزون المنخفض فقط
  const [sort, setSort] = useState<{ key: SortKey; down: boolean }>({ key: "name", down: false }); // عمود الترتيب واتجاهه
  const [importing, setImporting] = useState(false); // هل نافذة الاستيراد مفتوحة
  const [editing, setEditing] = useState<Product | "new" | null>(null); // المنتج المفتوح، أو new للإضافة، أو null إذا النموذج مغلق
  const [deleting, setDeleting] = useState<Product | null>(null); // المنتج الذي نؤكد حذفه
  const [zoomed, setZoomed] = useState<Product | null>(null); // المنتج الذي نكبر صورته

  useEffect(() => { // عند فتح الصفحة
    Promise.all([apiRequest<Product[]>("/product", token), apiRequest<Category[]>("/category", token)]) // طلب المنتجات والتصنيفات معًا
      .then(([productList, categoryList]) => { // بعد وصولهما
        setProducts(productList); // حفظ المنتجات
        setCategories(categoryList); // حفظ التصنيفات
        setError(""); // مسح الخطأ السابق
      }) // نهاية النجاح
      .catch((err: Error) => setError(err.message)) // عرض الخطأ
      .finally(() => setLoading(false)); // انتهى التحميل
  }, [token, attempt]); // يعاد إذا تغير التوكن أو ضغط المستخدم إعادة المحاولة

  const retry = () => { // إعادة التحميل بعد الخطأ
    setError(""); // مسح الخطأ
    setLoading(true); // إظهار هيكل التحميل
    setAttempt((current) => current + 1); // محاولة جديدة
  }; // نهاية الدالة

  const clearFilters = () => { // إظهار كل المنتجات
    setSearch(""); // مسح البحث
    setCategoryId(""); // كل التصنيفات
    setLowOnly(false); // كل الكميات
  }; // نهاية الدالة

  const text = search.trim().toLowerCase(); // نص البحث بشكل موحد
  const lowCount = products.filter(stockLabel).length; // عدد المنتجات منخفضة المخزون
  const visible = products.filter((product) => // المنتجات المطابقة للبحث والتصفية
    (!categoryId || product.categoryId === categoryId) && // حسب التصنيف
    (!lowOnly || stockLabel(product)) && // حسب المخزون
    `${product.name} ${product.specs} ${product.barcode}`.toLowerCase().includes(text)) // حسب الاسم أو المواصفات أو الباركود
    .sort((a, b) => { // ترتيب النتائج
      const first = a[sort.key] ?? 0; // قيمة المنتج الأول
      const second = b[sort.key] ?? 0; // قيمة المنتج الثاني
      const order = typeof first === "number" ? first - Number(second) : first.localeCompare(String(second), "ar"); // مقارنة رقم أو نص
      return sort.down ? -order : order; // تصاعدي أو تنازلي
    }); // نهاية الترتيب

  const handleSaved = (saved: Product) => { // بعد حفظ المنتج
    const exists = products.some((p) => p.id === saved.id); // هل كان موجودًا
    setProducts((current) => exists
      ? current.map((p) => (p.id === saved.id ? saved : p)) // نعم، نحدثه
      : [...current, saved]); // لا، نضيفه
    setEditing(null); // إغلاق النموذج
    showToast(exists ? "تم حفظ التعديل" : "تمت إضافة المنتج"); // رسالة نجاح
  }; // نهاية الدالة

  const handleDelete = async (product: Product) => { // بعد تأكيد الحذف
    try { // نحاول الحذف
      await apiRequest(`/product/${product.id}`, token, "DELETE"); // إرسال الحذف
      setProducts((current) => current.filter((p) => p.id !== product.id)); // إزالته من القائمة
      showToast("تم حذف المنتج"); // رسالة نجاح
    } catch (err) { // إذا صار خطأ
      showToast((err as Error).message, true); // عرض الخطأ
    } // نهاية المحاولة
    setDeleting(null); // إغلاق نافذة التأكيد
  }; // نهاية الدالة

  const sortHeader = (key: SortKey, label: string) => ( // عنوان عمود، والضغط عليه يرتب القائمة
    <th className={key} aria-sort={sort.key !== key ? "none" : sort.down ? "descending" : "ascending"}>
      <button onClick={() => setSort({ key, down: sort.key === key && !sort.down })}>
        {label}
        {sort.key === key && (sort.down ? <ArrowDown size={14} aria-hidden="true" /> : <ArrowUp size={14} aria-hidden="true" />)}
      </button>
    </th>
  ); // نهاية العنوان

  return ( // واجهة الصفحة
    <>
      <header className="page-head"> {/* العنوان والعدد وزر الإضافة */}
        <h1>المنتجات</h1>
        {!loading && !error && <span>{visible.length === products.length ? products.length : `${visible.length} من ${products.length}`}</span>}
        {isAdmin && <button className="button" onClick={() => setImporting(true)}><FileSpreadsheet size={18} aria-hidden="true" />استيراد من إكسل</button>} {/* للمدير فقط */}
        {isAdmin && categories.length > 0 && <button className="button primary" onClick={() => setEditing("new")}><Plus size={18} aria-hidden="true" />إضافة منتج</button>} {/* للمدير فقط */}
      </header>

      <div className="tools"> {/* البحث والتصفية */}
        <label className="search"><Search size={18} aria-hidden="true" /><input type="search" aria-label="بحث" placeholder="ابحث بالاسم أو الباركود" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <select aria-label="التصنيف" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">كل التصنيفات</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
        {(lowCount > 0 || lowOnly) && <button className="button low-filter" aria-pressed={lowOnly} onClick={() => setLowOnly(!lowOnly)}>المخزون المنخفض <b>{lowCount}</b></button>}
      </div>

      {loading && <Skeleton />} {/* أثناء التحميل */}
      {error && <Notice text={error} action="إعادة المحاولة" onAction={retry} />} {/* خطأ التحميل */}
      {!loading && !error && visible.length === 0 && ( // القائمة فارغة
        products.length > 0 ? <Notice text="لا توجد نتائج مطابقة" action="مسح البحث والتصفية" onAction={clearFilters} />
          : isAdmin && categories.length === 0 ? <Notice text="أضف تصنيفًا أولًا، ثم أضف المنتجات" action="إدارة التصنيفات" onAction={() => navigate("/categories")} />
            : <Notice text="لا توجد منتجات" />
      )}

      {visible.length > 0 && ( // جدول المنتجات، ويتحول في الجوال إلى قائمة
        <table className="products">
          <thead>
            <tr>
              <th className="image"><span className="sr-only">الصورة</span></th>
              {sortHeader("name", "المنتج")}
              {sortHeader("categoryName", "التصنيف")}
              <th className="barcode">الباركود</th>
              {isAdmin && sortHeader("cost", "الشراء (ريال)")}{/* للمدير فقط */}
              {sortHeader("price", "البيع (ريال)")}
              {sortHeader("quantity", "المتوفر")}
              {isAdmin && <th className="actions"><span className="sr-only">إجراءات</span></th>}{/* للمدير فقط */}
            </tr>
          </thead>
          <tbody>
            <AnimatePresence>
              {visible.map((product, index) => ( // صف لكل منتج
                <motion.tr key={product.id} {...rowMotion(index, visible.length < 120)}>
                  <td className="image"><ProductImage key={product.imageUrl} product={product} onOpen={() => setZoomed(product)} /></td>
                  <td className="name"><strong>{product.name}</strong>{product.specs && <small>{product.specs}</small>}</td>
                  <td className="categoryName">{product.categoryName}</td>
                  <td className="barcode"><bdi>{product.barcode}</bdi></td>
                  {isAdmin && <td className="cost">{formatMoney(product.cost ?? 0)}</td>}{/* للمدير فقط */}
                  <td className="price"><strong>{formatMoney(product.price)}</strong></td>
                  <td className="quantity">
                    <span><b>{formatQuantity(product.quantity)}</b> {UNIT_NAMES[product.unit]}</span>
                    {stockLabel(product) && <span className={product.quantity === 0 ? "low out" : "low"}>{stockLabel(product)}</span>}
                  </td>
                  {isAdmin && ( // أزرار المدير
                    <td className="actions">
                      <button className="icon-button" onClick={() => setEditing(product)} aria-label={`تعديل ${product.name}`} title="تعديل"><Pencil size={17} /></button>
                      <button className="icon-button" onClick={() => setDeleting(product)} aria-label={`حذف ${product.name}`} title="حذف"><Trash2 size={17} /></button>
                    </td>
                  )}
                </motion.tr>
              ))}
            </AnimatePresence>
          </tbody>
        </table>
      )}

      <AnimatePresence> {/* النوافذ */}
        {importing && <ImportDialog key="import" onClose={() => setImporting(false)} />}
        {editing && <ProductForm key="form" product={editing === "new" ? null : editing} categories={categories} onSaved={handleSaved} onCancel={() => setEditing(null)} />}
        {deleting && <ConfirmDialog key="confirm" title={`حذف «${deleting.name}»؟`} action="حذف المنتج" onConfirm={() => handleDelete(deleting)} onClose={() => setDeleting(null)} />}
        {zoomed && <Dialog key="image" kind="image" title={zoomed.name} onClose={() => setZoomed(null)}><img src={`${BASE_URL}${zoomed.imageUrl}`} alt={`صورة ${zoomed.name}`} /></Dialog>}
      </AnimatePresence>
    </>
  ); // نهاية الواجهة
}; // نهاية المكون

export default ProductsPage; // تصدير الصفحة
