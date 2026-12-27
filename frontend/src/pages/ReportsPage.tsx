import { useEffect, useState } from "react"; // أدوات React
import { FileDown } from "lucide-react"; // أيقونة الحفظ
import Notice from "../components/Notice"; // رسالة الخطأ والفترة الفارغة
import SalesChart from "../components/SalesChart"; // الرسم البياني
import Skeleton from "../components/Skeleton"; // هيكل التحميل
import { apiRequest } from "../services/api"; // دالة الطلبات
import { shiftDay, today } from "../services/dates"; // دوال التاريخ
import { formatDay, formatMoney, formatPeriod, formatQuantity } from "../services/format"; // عرض الأرقام والتاريخ
import { useLive } from "../context/Live/LiveContext"; // التحديث المباشر
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول
import { UNIT_NAMES, type Report } from "../types"; // الأنواع المشتركة

interface Range { // الفترة
  from: string; // أول يوم
  to: string; // آخر يوم
} // نهاية الواجهة

const getPresets = (): (Range & { name: string })[] => { // الفترات الجاهزة
  const day = today(); // تاريخ اليوم
  const monthStart = `${day.slice(0, 7)}-01`; // أول الشهر
  const lastMonthEnd = shiftDay(monthStart, -1); // آخر الشهر الماضي
  return [ // القائمة
    { name: "اليوم", from: day, to: day }, // يوم واحد
    { name: "آخر 7 أيام", from: shiftDay(day, -6), to: day }, // أسبوع مع اليوم
    { name: "هذا الشهر", from: monthStart, to: day }, // من أول الشهر
    { name: "الشهر الماضي", from: `${lastMonthEnd.slice(0, 7)}-01`, to: lastMonthEnd }, // الشهر السابق كاملًا
    { name: "هذه السنة", from: `${day.slice(0, 4)}-01-01`, to: day }, // من أول السنة
  ]; // نهاية القائمة
}; // نهاية الدالة

const ReportsPage = () => { // صفحة التقارير، للمدير فقط
  const { token } = useAuth(); // أخذ التوكن
  const [presets] = useState(getPresets); // الفترات الجاهزة
  const [range, setRange] = useState<Range>({ from: presets[2].from, to: presets[2].to }); // الفترة المختارة، وتبدأ بهذا الشهر
  const [report, setReport] = useState<Report | null>(null); // التقرير
  const [error, setError] = useState(""); // خطأ التحميل
  const [attempt, setAttempt] = useState(0); // رقم محاولة التحميل
  useLive(["sales"], () => setAttempt((current) => current + 1)); // تحديث البيانات إذا تغيرت في أي جهاز

  useEffect(() => { // عند فتح الصفحة أو تغيير الفترة
    let active = true; // هل الطلب ما زال مطلوبًا
    apiRequest<Report>(`/report?from=${range.from}&to=${range.to}`, token) // طلب التقرير
      .then((data) => { if (active) { setReport(data); setError(""); } }) // حفظه
      .catch((err: Error) => { if (active) { setReport(null); setError(err.message); } }); // عرض الخطأ
    return () => { active = false; }; // نتجاهل الرد القديم إذا تغيرت الفترة
  }, [token, range, attempt]); // يعاد مع كل فترة

  const periodText = range.from === range.to ? formatDay(range.from) : `من ${formatDay(range.from)} إلى ${formatDay(range.to)}`; // وصف الفترة

  const handlePrint = () => { // حفظ التقرير PDF من نافذة الطباعة
    const oldTitle = document.title; // عنوان الصفحة الحالي
    document.title = `تقرير سمارت ستوك ${range.from} ${range.to}`; // يصبح اسم الملف
    window.print(); // فتح نافذة الطباعة
    document.title = oldTitle; // إرجاع العنوان
  }; // نهاية الدالة

  return ( // واجهة الصفحة
    <div className="report">
      <header className="page-head">
        <h1>التقارير</h1>
        <button className="button primary" onClick={handlePrint} disabled={!report}><FileDown size={18} aria-hidden="true" />حفظ PDF</button>
      </header>

      <div className="tools"> {/* اختيار الفترة */}
        <div className="presets" role="group" aria-label="فترات جاهزة">
          {presets.map(({ name, from, to }) => <button key={name} className="button" aria-pressed={range.from === from && range.to === to} onClick={() => setRange({ from, to })}>{name}</button>)}
        </div>
        <label className="date">من<input type="date" value={range.from} max={range.to} onChange={(e) => e.target.value && setRange({ ...range, from: e.target.value })} /></label>
        <label className="date">إلى<input type="date" value={range.to} min={range.from} onChange={(e) => e.target.value && setRange({ ...range, to: e.target.value })} /></label>
      </div>

      <div className="report-title"><strong>تقرير سمارت ستوك</strong><p>{periodText}</p></div> {/* يظهر في ملف PDF فقط */}
      {error && <Notice text={error} action="إعادة المحاولة" onAction={() => setAttempt((current) => current + 1)} />} {/* خطأ التحميل */}
      {!report && !error && <Skeleton />} {/* أثناء التحميل */}
      {report && report.count === 0 && report.refunds === 0 && <Notice text="لا توجد مبيعات في هذه الفترة" />}

      {report && (report.count > 0 || report.refunds > 0) && ( // التقرير
        <>
          <dl className="figures"> {/* أهم الأرقام */}
            <div><dt>صافي المبيعات</dt><dd>{formatMoney(report.net)} <small>ريال</small></dd></div>
            <div><dt>الربح</dt><dd>{formatMoney(report.profit)} <small>ريال</small></dd></div>
            <div><dt>عدد الفواتير</dt><dd>{report.count}</dd></div>
            <div><dt>متوسط الفاتورة</dt><dd>{formatMoney(report.average)} <small>ريال</small></dd></div>
          </dl>

          {report.periods.length > 1 && ( // الرسم، ولا فائدة منه ليوم واحد
            <section>
              <h2>صافي المبيعات {report.monthly ? "لكل شهر" : "لكل يوم"} <small>بالريال</small></h2>
              <SalesChart report={report} />
              <details>
                <summary>عرض الأرقام في جدول</summary>
                <table className="plain">
                  <thead><tr><th>{report.monthly ? "الشهر" : "اليوم"}</th><th>صافي المبيعات</th><th>الربح</th></tr></thead>
                  <tbody>{report.periods.map((p) => <tr key={p.date}><td>{formatPeriod(p.date, report.monthly)}</td><td>{formatMoney(p.sales)}</td><td>{formatMoney(p.profit)}</td></tr>)}</tbody>
                </table>
              </details>
            </section>
          )}

          <div className="report-pair">
            <section>
              <h2>حساب الربح</h2>
              <dl className="statement">
                <div><dt>المبيعات شاملة الضريبة</dt><dd>{formatMoney(report.sales + report.discounts)}</dd></div>
                {report.discounts > 0 && <div><dt>ناقص الخصومات</dt><dd>{formatMoney(report.discounts)}</dd></div>} {/* إذا فيه خصومات */}
                <div><dt>ناقص المرتجعات</dt><dd>{formatMoney(report.refunds)}</dd></div>
                <div className="line"><dt>صافي المبيعات</dt><dd>{formatMoney(report.net)}</dd></div>
                <div><dt>ناقص ضريبة القيمة المضافة</dt><dd>{formatMoney(report.vat)}</dd></div>
                <div><dt>ناقص تكلفة البضاعة بدون ضريبتها</dt><dd>{formatMoney(report.cost)}</dd></div>
                <div className="line"><dt>الربح</dt><dd>{formatMoney(report.profit)}</dd></div>
              </dl>
              <small>قبل خصم المصاريف مثل الإيجار والرواتب.</small>
            </section>
            <section>
              <h2>طرق الدفع</h2>
              <dl className="statement">
                <div><dt>نقدي</dt><dd>{formatMoney(report.cash)}</dd></div>
                <div><dt>شبكة</dt><dd>{formatMoney(report.card)}</dd></div>
                <div className="line"><dt>المجموع</dt><dd>{formatMoney(report.net)}</dd></div>
              </dl>
              <small>بعد خصم المرتجعات من طريقة الدفع نفسها.</small>
            </section>
          </div>

          {report.products.length > 0 && ( // أكثر المنتجات مبيعًا
            <section>
              <h2>أكثر المنتجات مبيعًا</h2>
              <table className="plain">
                <thead><tr><th>المنتج</th><th>الكمية</th><th>المبيعات</th><th>الربح</th></tr></thead>
                <tbody>
                  {report.products.map((product, index) => ( // صف لكل منتج
                    <tr key={index}>
                      <td><strong>{product.name}</strong>{product.specs && <small>{product.specs}</small>}</td>
                      <td>{formatQuantity(product.quantity)} {UNIT_NAMES[product.unit]}</td>
                      <td>{formatMoney(product.sales)}</td>
                      <td>{formatMoney(product.profit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </>
      )}
    </div>
  ); // نهاية الواجهة
}; // نهاية المكون

export default ReportsPage; // تصدير الصفحة
