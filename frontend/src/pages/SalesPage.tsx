import { useEffect, useState } from "react"; // أدوات React
import { useNavigate } from "react-router-dom"; // للانتقال إلى البيع
import { AnimatePresence, motion } from "motion/react"; // مكتبة الحركة
import { Plus, ReceiptText } from "lucide-react"; // الأيقونات
import Notice from "../components/Notice"; // رسالة القائمة الفارغة
import Receipt from "../components/Receipt"; // الفاتورة
import Skeleton from "../components/Skeleton"; // هيكل التحميل
import { apiRequest } from "../services/api"; // دالة الطلبات
import { formatDate, formatMoney } from "../services/format"; // عرض الأرقام والتاريخ
import { rowMotion } from "../constants/motion"; // حركة الصفوف
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول
import { PAYMENT_NAMES, type Sale } from "../types"; // الأنواع المشتركة

const SalesPage = () => { // سجل الفواتير: المدير يرى الكل، والكاشير يرى فواتيره
  const { token, user } = useAuth(); // التوكن والمستخدم
  const isAdmin = user?.role === "admin"; // هل هو مدير
  const navigate = useNavigate(); // الانتقال بين الصفحات
  const [sales, setSales] = useState<Sale[]>([]); // قائمة الفواتير
  const [loading, setLoading] = useState(true); // هل التحميل جاري
  const [error, setError] = useState(""); // خطأ التحميل
  const [attempt, setAttempt] = useState(0); // رقم محاولة التحميل
  const [opened, setOpened] = useState<Sale | null>(null); // الفاتورة المفتوحة

  useEffect(() => { // عند فتح الصفحة
    apiRequest<Sale[]>("/sale", token) // طلب الفواتير
      .then(setSales) // حفظها في الحالة
      .catch((err: Error) => setError(err.message)) // عرض الخطأ
      .finally(() => setLoading(false)); // انتهى التحميل
  }, [token, attempt]); // يعاد إذا تغير التوكن أو ضغط المستخدم إعادة المحاولة

  const retry = () => { // إعادة التحميل بعد الخطأ
    setError(""); // مسح الخطأ
    setLoading(true); // إظهار هيكل التحميل
    setAttempt((current) => current + 1); // محاولة جديدة
  }; // نهاية الدالة

  return ( // واجهة الصفحة
    <div className="medium"> {/* الحاوية */}
      <header className="page-head">
        <h1>الفواتير</h1>
        {sales.length > 0 && <span>{sales.length < 200 ? sales.length : "آخر 200"}</span>}
        <button className="button primary" onClick={() => navigate("/pos")}><Plus size={18} aria-hidden="true" />بيع جديد</button>
      </header>

      {loading && <Skeleton />} {/* أثناء التحميل */}
      {error && <Notice text={error} action="إعادة المحاولة" onAction={retry} />} {/* خطأ التحميل */}
      {!loading && !error && sales.length === 0 && <Notice text="لا توجد فواتير" />}

      {sales.length > 0 && ( // جدول الفواتير
        <table className="sales">
          <thead><tr><th>الرقم</th><th>التاريخ</th>{isAdmin && <th>البائع</th>}<th>الدفع</th><th>الإجمالي (ريال)</th><th className="actions"><span className="sr-only">عرض</span></th></tr></thead>
          <tbody>
            {sales.map((sale, index) => ( // صف لكل فاتورة
              <motion.tr key={sale.id} {...rowMotion(index, false)}>
                <td className="number"><strong>{sale.number}</strong></td>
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

      <AnimatePresence>{opened && <Receipt sale={opened} closeText="إغلاق" onClose={() => setOpened(null)} />}</AnimatePresence>
    </div> // نهاية الحاوية
  ); // نهاية الواجهة
}; // نهاية المكون

export default SalesPage; // تصدير الصفحة
