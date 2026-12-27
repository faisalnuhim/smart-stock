import { useEffect, useState } from "react"; // أدوات React
import { Link } from "react-router-dom"; // روابط التنقل
import { AnimatePresence } from "motion/react"; // مكتبة الحركة
import { PackagePlus, ReceiptText } from "lucide-react"; // الأيقونات
import Notice from "./Notice"; // رسالة الخطأ
import Receipt from "./Receipt"; // الفاتورة
import Skeleton from "./Skeleton"; // هيكل التحميل
import StockForm from "./StockForm"; // نموذج إضافة بضاعة
import { apiRequest } from "../services/api"; // دالة الطلبات
import { today } from "../services/dates"; // تاريخ اليوم
import { formatDate, formatMoney, formatQuantity } from "../services/format"; // عرض الأرقام والتاريخ
import { stockLabel } from "../services/stock"; // علامة المخزون
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول
import { useLive } from "../context/Live/LiveContext"; // التحديث المباشر
import { useToast } from "../context/Toast/ToastContext"; // رسائل النجاح والخطأ
import { UNIT_NAMES, type Product, type Report, type Sale } from "../types"; // الأنواع المشتركة

const LOW_LIMIT = 6; // عدد المنتجات المنخفضة المعروضة

interface HomeData { // بيانات الصفحة
  report: Report; // تقرير اليوم
  low: Product[]; // المنتجات منخفضة المخزون
  sales: Sale[]; // آخر الفواتير
} // نهاية الواجهة

const AdminHome = () => { // حالة المحل اليوم، للمدير فقط
  const { token } = useAuth(); // أخذ التوكن
  const showToast = useToast(); // إظهار الرسائل
  const [data, setData] = useState<HomeData | null>(null); // البيانات
  const [error, setError] = useState(""); // خطأ التحميل
  const [attempt, setAttempt] = useState(0); // رقم محاولة التحميل
  const [opened, setOpened] = useState<Sale | null>(null); // الفاتورة المفتوحة
  const [adding, setAdding] = useState<Product | null>(null); // المنتج الذي نضيف له بضاعة
  const refresh = () => setAttempt((current) => current + 1); // تحديث البيانات
  useLive(["products", "sales"], refresh); // تتغير الأرقام مع كل بيع في أي جهاز

  useEffect(() => { // عند فتح الصفحة ومع كل تحديث
    let active = true; // هل الطلب ما زال مطلوبًا
    const day = today(); // تاريخ اليوم
    Promise.all([ // طلب كل البيانات معًا
      apiRequest<Report>(`/report?from=${day}&to=${day}`, token), // تقرير اليوم
      apiRequest<Product[]>("/product", token), // المنتجات
      apiRequest<Sale[]>("/sale?limit=5", token), // آخر خمس فواتير
    ]).then(([report, products, sales]) => { // بعد وصولها
      if (!active) return; // جاء طلب أحدث
      setData({ report, sales, low: products.filter(stockLabel).sort((a, b) => a.quantity - b.quantity) }); // الأقل كمية أولًا
      setError(""); // مسح الخطأ
    }).catch((err: Error) => { if (active) setError(err.message); }); // عرض الخطأ
    return () => { active = false; }; // نتجاهل الرد القديم
  }, [token, attempt]); // يعاد مع كل تحديث

  if (!data) return error ? <Notice text={error} action="إعادة المحاولة" onAction={refresh} /> : <Skeleton />; // قبل وصول البيانات
  const { report, low, sales } = data; // البيانات

  return ( // واجهة الصفحة
    <>
      <dl className="figures"> {/* أرقام اليوم، وتلمع إذا تغيرت */}
        <div><dt>مبيعات اليوم</dt><dd key={report.net}>{formatMoney(report.net)} <small>ريال</small></dd></div>
        <div><dt>الربح</dt><dd key={report.profit}>{formatMoney(report.profit)} <small>ريال</small></dd></div>
        <div><dt>عدد الفواتير</dt><dd key={report.count}>{report.count}</dd></div>
        <div><dt>المرتجعات</dt><dd key={report.refunds}>{formatMoney(report.refunds)} <small>ريال</small></dd></div>
      </dl>

      <div className="home-pair">
        <section>
          <h2>يحتاج انتباهك {low.length > 0 && <small>{low.length}</small>}</h2>
          {low.length === 0 && <p className="home-empty">كل الكميات كافية</p>}
          <ul className="home-list">
            {low.slice(0, LOW_LIMIT).map((product) => ( // سطر لكل منتج منخفض
              <li key={product.id}>
                <span><strong>{product.name}</strong>{product.specs && <small>{product.specs}</small>}</span>
                <span className={product.quantity === 0 ? "low out" : "low"}>{product.quantity === 0 ? "نفد" : `بقي ${formatQuantity(product.quantity)} ${UNIT_NAMES[product.unit]}`}</span>
                <button className="icon-button" onClick={() => setAdding(product)} aria-label={`إضافة بضاعة إلى ${product.name}`} title="إضافة بضاعة"><PackagePlus size={18} /></button>
              </li>
            ))}
          </ul>
          {low.length > LOW_LIMIT && <Link className="home-more" to="/stock">عرض الكل في المخزون</Link>}
        </section>

        <section>
          <h2>آخر المبيعات</h2>
          {sales.length === 0 && <p className="home-empty">لا توجد فواتير بعد</p>}
          <ul className="home-list">
            {sales.map((sale) => ( // سطر لكل فاتورة
              <li key={sale.id}>
                <span><strong>فاتورة {sale.number}</strong><small>{sale.cashierName}، {formatDate(sale.createdAt)}</small></span>
                <b>{formatMoney(sale.total)}</b>
                <button className="icon-button" onClick={() => setOpened(sale)} aria-label={`عرض الفاتورة ${sale.number}`} title="عرض الفاتورة"><ReceiptText size={18} /></button>
              </li>
            ))}
          </ul>
          {sales.length > 0 && <Link className="home-more" to="/sales">كل الفواتير</Link>}
        </section>
      </div>

      <AnimatePresence> {/* النوافذ */}
        {opened && <Receipt key="receipt" sale={opened} closeText="إغلاق" onClose={() => setOpened(null)} />}
        {adding && <StockForm key="stock" kind="add" product={low.find((p) => p.id === adding.id) ?? adding} onSaved={() => { setAdding(null); refresh(); showToast("تم تحديث الكمية"); }} onCancel={() => setAdding(null)} />}
      </AnimatePresence>
    </>
  ); // نهاية الواجهة
}; // نهاية المكون

export default AdminHome; // تصدير المكون
