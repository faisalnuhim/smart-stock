import { useEffect, useState, type FormEvent } from "react"; // أدوات React
import { useNavigate } from "react-router-dom"; // للانتقال إلى البيع
import { AnimatePresence, motion } from "motion/react"; // مكتبة الحركة
import { Plus, ReceiptText, Search } from "lucide-react"; // الأيقونات
import Notice from "../components/Notice"; // رسالة القائمة الفارغة
import Receipt from "../components/Receipt"; // الفاتورة
import RefundForm from "../components/RefundForm"; // نموذج الإرجاع
import Skeleton from "../components/Skeleton"; // هيكل التحميل
import { apiRequest } from "../services/api"; // دالة الطلبات
import { formatDate, formatMoney } from "../services/format"; // عرض الأرقام والتاريخ
import { rowMotion } from "../constants/motion"; // حركة الصفوف
import { useLive } from "../context/Live/LiveContext"; // التحديث المباشر
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول
import { useToast } from "../context/Toast/ToastContext"; // رسائل النجاح والخطأ
import { PAYMENT_NAMES, type Sale } from "../types"; // الأنواع المشتركة

const PAGE = 200; // عدد الفواتير في كل مرة

const refundLabel = (sale: Sale) => { // علامة الإرجاع
  if (sale.refunds.length === 0) return ""; // لم يرجع شيء
  return sale.items.every((item) => item.returned >= item.quantity) ? "مرتجعة" : "مرتجعة جزئيًا"; // كاملة أو جزء منها
}; // نهاية الدالة

const SalesPage = () => { // سجل الفواتير: المدير يرى الكل، والكاشير يرى فواتيره
  const { token, user } = useAuth(); // التوكن والمستخدم
  const isAdmin = user?.role === "admin"; // هل هو مدير
  const showToast = useToast(); // إظهار الرسائل
  const navigate = useNavigate(); // الانتقال بين الصفحات
  const [sales, setSales] = useState<Sale[]>([]); // قائمة الفواتير
  const [loading, setLoading] = useState(true); // هل التحميل جاري
  const [error, setError] = useState(""); // خطأ التحميل
  const [attempt, setAttempt] = useState(0); // رقم محاولة التحميل
  const [from, setFrom] = useState(""); // من يوم، أو فارغ
  const [to, setTo] = useState(""); // إلى يوم، أو فارغ
  const [limit, setLimit] = useState(PAGE); // عدد الفواتير المطلوبة
  useLive(["sales"], () => setAttempt((current) => current + 1)); // تحديث القائمة مع كل بيع في أي جهاز
  const [opened, setOpened] = useState<Sale | null>(null); // الفاتورة المفتوحة
  const [refunding, setRefunding] = useState<Sale | null>(null); // الفاتورة التي نرجع منها
  const [refundedOnly, setRefundedOnly] = useState(false); // عرض المرتجعات فقط
  const [number, setNumber] = useState(""); // رقم الفاتورة في البحث

  useEffect(() => { // عند فتح الصفحة
    let active = true; // هل الطلب ما زال مطلوبًا
    const query = new URLSearchParams({ limit: String(limit), ...(refundedOnly ? { refunded: "1" } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}) }); // شروط العرض
    apiRequest<Sale[]>(`/sale?${query}`, token) // طلب الفواتير
      .then((list) => { if (active) { setSales(list); setError(""); } }) // حفظها في الحالة
      .catch((err: Error) => { if (active) setError(err.message); }) // عرض الخطأ
      .finally(() => setLoading(false)); // انتهى التحميل
    return () => { active = false; }; // نتجاهل الرد القديم إذا تغيرت التصفية
  }, [token, attempt, refundedOnly, from, to, limit]); // يعاد إذا تغير التوكن أو ضغط المستخدم إعادة المحاولة

  const retry = () => { // إعادة التحميل بعد الخطأ
    setError(""); // مسح الخطأ
    setLoading(true); // إظهار هيكل التحميل
    setAttempt((current) => current + 1); // محاولة جديدة
  }; // نهاية الدالة

  const handleSearch = async (e: FormEvent) => { // البحث برقم الفاتورة
    e.preventDefault(); // منع تحديث الصفحة
    if (!number.trim()) return; // البحث فارغ
    try { // نحاول البحث
      setOpened(await apiRequest<Sale>(`/sale/number/${encodeURIComponent(number.trim())}`, token)); // فتح الفاتورة
      setNumber(""); // تفريغ البحث
    } catch (err) { // إذا لم نجدها
      showToast((err as Error).message, true); // عرض الخطأ
    } // نهاية المحاولة
  }; // نهاية الدالة

  const handleRefunded = (saved: Sale) => { // بعد الإرجاع
    setSales((current) => current.map((s) => (s.id === saved.id ? saved : s))); // تحديثها في القائمة
    setRefunding(null); // إغلاق النموذج
    setOpened(saved); // عرض الفاتورة بعد الإرجاع
    showToast(`يرجع للعميل ${formatMoney(saved.refunds[saved.refunds.length - 1].total)} ريال`); // تذكير بالمبلغ
  }; // نهاية الدالة

  return ( // واجهة الصفحة
    <div className="medium"> {/* الحاوية */}
      <header className="page-head">
        <h1>الفواتير</h1>
        {sales.length > 0 && <span>{sales.length < limit ? sales.length : `آخر ${limit}`}</span>}
        <button className="button primary" onClick={() => navigate("/pos")}><Plus size={18} aria-hidden="true" />بيع جديد</button>
      </header>

      <div className="tools"> {/* البحث والتصفية */}
        <form className="search-form" onSubmit={handleSearch}>
          <label className="search"><Search size={18} aria-hidden="true" /><input type="search" inputMode="numeric" aria-label="رقم الفاتورة" placeholder="رقم الفاتورة" value={number} onChange={(e) => setNumber(e.target.value)} /></label>
          <button type="submit" className="button">فتح</button>
        </form>
        <button className="button" aria-pressed={refundedOnly} onClick={() => setRefundedOnly(!refundedOnly)}>المرتجعات فقط</button>
        <div className="dates"> {/* الفترة */}
          <label className="date">من<input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="date">إلى<input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} /></label>
          {(from || to) && <button className="button" onClick={() => { setFrom(""); setTo(""); }}>كل التواريخ</button>}
        </div>
      </div>

      {loading && <Skeleton />} {/* أثناء التحميل */}
      {error && <Notice text={error} action="إعادة المحاولة" onAction={retry} />} {/* خطأ التحميل */}
      {!loading && !error && sales.length === 0 && <Notice text={from || to ? "لا توجد فواتير في هذه الفترة" : refundedOnly ? "لا توجد فواتير مرتجعة" : "لا توجد فواتير"} />}

      {sales.length > 0 && ( // جدول الفواتير
        <table className="sales">
          <thead><tr><th>الرقم</th><th>التاريخ</th>{isAdmin && <th>البائع</th>}<th>الدفع</th><th>الإجمالي (ريال)</th><th className="actions"><span className="sr-only">عرض</span></th></tr></thead>
          <tbody>
            {sales.map((sale, index) => ( // صف لكل فاتورة
              <motion.tr key={sale.id} {...rowMotion(index, false)}>
                <td className="number"><strong>{sale.number}</strong>{refundLabel(sale) && <span className="tag">{refundLabel(sale)}</span>}</td>
                <td className="date">{formatDate(sale.createdAt)}</td>
                {isAdmin && <td className="cashier">{sale.cashierName}</td>}{/* للمدير فقط */}
                <td className="payment">{PAYMENT_NAMES[sale.payment]}</td>
                <td className="price"><strong>{formatMoney(sale.total)}</strong></td>
                <td className="actions"><button className="icon-button" onClick={() => setOpened(sale)} aria-label={`عرض الفاتورة ${sale.number}`} title="عرض الفاتورة"><ReceiptText size={18} /></button></td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      )}

      {sales.length === limit && <button className="button load-more" onClick={() => setLimit(limit + PAGE)}>عرض فواتير أقدم</button>} {/* إذا بقي المزيد */}

      <AnimatePresence> {/* النوافذ */}
        {opened && <Receipt key="receipt" sale={opened} closeText="إغلاق" onClose={() => setOpened(null)} onRefund={() => { setRefunding(opened); setOpened(null); }} />}
        {refunding && <RefundForm key="refund" sale={refunding} onSaved={handleRefunded} onCancel={() => setRefunding(null)} />}
      </AnimatePresence>
    </div> // نهاية الحاوية
  ); // نهاية الواجهة
}; // نهاية المكون

export default SalesPage; // تصدير الصفحة
