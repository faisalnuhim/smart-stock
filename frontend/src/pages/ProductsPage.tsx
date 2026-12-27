import { useEffect, useState } from "react"; // أدوات React
import { Link } from "react-router-dom"; // روابط التنقل
import ProductForm from "../components/ProductForm"; // نموذج المنتج
import { apiRequest } from "../services/api"; // دالة الطلبات
import { BASE_URL } from "../constants/baseUrl"; // رابط الباك اند
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول
import { UNIT_NAMES, type Category, type Product } from "../types"; // الأنواع المشتركة

const stockLabel = (product: Product) => { // علامة المخزون
  if (product.quantity === 0) return "نفد"; // لا توجد كمية
  if (product.quantity <= product.minQuantity) return "قارب على النفاد"; // وصل إلى حد التنبيه
  return ""; // الكمية كافية
}; // نهاية الدالة

const ProductsPage = () => { // صفحة المنتجات: المدير يعدل، والكاشير يشاهد
  const { token, user } = useAuth(); // التوكن والمستخدم
  const isAdmin = user?.role === "admin"; // هل هو مدير
  const [products, setProducts] = useState<Product[]>([]); // قائمة المنتجات
  const [categories, setCategories] = useState<Category[]>([]); // قائمة التصنيفات
  const [loading, setLoading] = useState(true); // هل التحميل جاري
  const [error, setError] = useState(""); // رسالة الخطأ
  const [search, setSearch] = useState(""); // نص البحث
  const [categoryId, setCategoryId] = useState(""); // التصنيف المختار للتصفية
  const [editing, setEditing] = useState<Product | "new" | null>(null); // المنتج المفتوح، أو new للإضافة، أو null إذا النموذج مغلق

  useEffect(() => { // عند فتح الصفحة
    Promise.all([apiRequest<Product[]>("/product", token), apiRequest<Category[]>("/category", token)]) // طلب المنتجات والتصنيفات معًا
      .then(([productList, categoryList]) => { // بعد وصولهما
        setProducts(productList); // حفظ المنتجات
        setCategories(categoryList); // حفظ التصنيفات
      }) // نهاية النجاح
      .catch((err: Error) => setError(err.message)) // عرض الخطأ
      .finally(() => setLoading(false)); // انتهى التحميل
  }, [token]); // يعاد فقط إذا تغير التوكن

  const text = search.trim().toLowerCase(); // نص البحث بشكل موحد
  const visible = products.filter((product) => // المنتجات المطابقة للبحث والتصفية
    (!categoryId || product.categoryId === categoryId) && // حسب التصنيف
    `${product.name} ${product.specs} ${product.barcode}`.toLowerCase().includes(text)); // حسب الاسم أو المواصفات أو الباركود

  const handleSaved = (saved: Product) => { // بعد حفظ المنتج
    setProducts((current) => current.some((p) => p.id === saved.id) // هل كان موجودًا
      ? current.map((p) => (p.id === saved.id ? saved : p)) // نعم، نحدثه
      : [...current, saved]); // لا، نضيفه
    setEditing(null); // إغلاق النموذج
  }; // نهاية الدالة

  const handleDelete = async (product: Product) => { // عند الضغط على حذف
    if (!window.confirm(`هل تريد حذف المنتج «${product.name}»؟`)) return; // التأكيد قبل الحذف
    setError(""); // مسح الخطأ السابق
    try { // نحاول الحذف
      await apiRequest(`/product/${product.id}`, token, "DELETE"); // إرسال الحذف
      setProducts((current) => current.filter((p) => p.id !== product.id)); // إزالته من القائمة
    } catch (err) { // إذا صار خطأ
      setError((err as Error).message); // عرض الخطأ
    } // نهاية المحاولة
  }; // نهاية الدالة

  if (editing) { // إذا النموذج مفتوح نعرضه بدل القائمة
    return <ProductForm product={editing === "new" ? null : editing} categories={categories} onSaved={handleSaved} onCancel={() => setEditing(null)} />;
  } // نهاية الشرط

  return ( // واجهة الصفحة
    <div style={{ maxWidth: 1000, margin: "0 auto", padding: 16 }}> {/* الحاوية */}
      <h1>المنتجات</h1> {/* العنوان */}
      <Link to="/">الرجوع للرئيسية</Link> {/* رابط الرجوع */}

      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 12, margin: "24px 0" }}> {/* البحث والتصفية */}
        <input type="search" aria-label="بحث" placeholder="ابحث بالاسم أو الباركود" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select aria-label="التصنيف" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">كل التصنيفات</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
        {isAdmin && categories.length > 0 && <button onClick={() => setEditing("new")}>إضافة منتج</button>} {/* للمدير فقط */}
      </div>
      {isAdmin && !loading && !error && categories.length === 0 && <p>أضف تصنيفًا أولًا من <Link to="/categories">إدارة التصنيفات</Link></p>}
      {error && <p style={{ color: "tomato" }}>{error}</p>} {/* عرض الخطأ إن وجد */}
      {loading && <p>جاري التحميل...</p>} {/* أثناء التحميل */}
      {!loading && !error && visible.length === 0 && <p>{products.length ? "لا توجد نتائج مطابقة" : "لا توجد منتجات"}</p>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: 16 }}> {/* شبكة البطاقات */}
        {visible.map((product) => ( // بطاقة لكل منتج
          <div key={product.id} style={{ border: "1px solid gray", borderRadius: 8, padding: 12 }}>
            {product.imageUrl // الصورة، أو مربع بديل
              ? <img src={`${BASE_URL}${product.imageUrl}`} alt={product.name} loading="lazy" style={{ width: "100%", height: 140, objectFit: "contain", background: "white", borderRadius: 4 }} />
              : <div style={{ height: 140, display: "grid", placeItems: "center", border: "1px dashed gray", borderRadius: 4 }}>بدون صورة</div>}
            <h3 style={{ marginBottom: 4 }}>{product.name}</h3>
            {product.specs && <div>{product.specs}</div>}
            <div>{product.categoryName}</div>
            <p><strong>{product.price} ريال</strong> / {UNIT_NAMES[product.unit]}</p>
            {isAdmin && <div>سعر الشراء: {product.cost} ريال</div>} {/* للمدير فقط */}
            <div>الكمية: {product.quantity}</div>
            {product.barcode && <div>الباركود: <bdi>{product.barcode}</bdi></div>}
            {stockLabel(product) && <p style={{ color: "orange", fontWeight: "bold" }}>{stockLabel(product)}</p>}
            {isAdmin && ( // أزرار المدير
              <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 12 }}>
                <button onClick={() => setEditing(product)}>تعديل</button>
                <button onClick={() => handleDelete(product)}>حذف</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div> // نهاية الحاوية
  ); // نهاية الواجهة
}; // نهاية المكون

export default ProductsPage; // تصدير الصفحة
