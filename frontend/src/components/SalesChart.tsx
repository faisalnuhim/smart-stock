import { useState } from "react"; // الحالة
import { formatMoney, formatPeriod } from "../services/format"; // عرض الأرقام والتاريخ
import type { Report } from "../types"; // نوع التقرير

const niceStep = (range: number) => { // اختيار خطوة مريحة لخطوط المقياس، مثل 50 أو 200
  const raw = range / 4; // أربع خطوات تقريبًا
  const power = 10 ** Math.floor(Math.log10(raw)); // أقرب قوة للعشرة
  return [1, 2, 5, 10].map((n) => n * power).find((n) => n >= raw)!; // أول خطوة تكفي
}; // نهاية الدالة

const SalesChart = ({ report }: { report: Report }) => { // رسم المبيعات لكل يوم أو شهر
  const [active, setActive] = useState<number | null>(null); // العمود الذي عليه المؤشر
  const { periods, monthly } = report; // بيانات الرسم
  const highest = Math.max(0, ...periods.map((p) => p.sales)); // أعلى قيمة
  const lowest = Math.min(0, ...periods.map((p) => p.sales)); // أقل قيمة، سالبة إذا زادت المرتجعات على المبيعات
  const step = niceStep(highest - lowest || 100); // خطوة المقياس
  const top = Math.max(step, Math.ceil(highest / step) * step); // أعلى المقياس
  const bottom = Math.floor(lowest / step) * step; // أسفل المقياس
  const ticks = Array.from({ length: Math.round((top - bottom) / step) + 1 }, (_, i) => bottom + i * step); // خطوط المقياس
  const place = (value: number) => ((value - bottom) / (top - bottom)) * 100; // مكان القيمة بالنسبة المئوية
  const every = Math.ceil(periods.length / 8); // نكتب ثمانية تواريخ تقريبًا حتى لا تتداخل، ونصفها في الجوال
  const shown = active === null ? null : periods[active]; // بيانات العمود المختار

  return ( // واجهة الرسم
    <div className="chart" onPointerLeave={() => setActive(null)}>
      <div className="chart-plot" aria-hidden="true"> {/* التفاصيل نفسها موجودة في الجدول أسفله */}
        {ticks.map((tick) => <div key={tick} className={tick === 0 ? "chart-line zero" : "chart-line"} style={{ bottom: `${place(tick)}%` }}><span>{tick.toLocaleString("en-US")}</span></div>)}
        <div className="chart-bars">
          {periods.map((period, index) => ( // عمود لكل يوم أو شهر
            <div key={period.date} className={index === active ? "chart-column active" : "chart-column"} onPointerEnter={() => setActive(index)} onPointerDown={() => setActive(index)}>
              <i className={period.sales < 0 ? "below" : ""} style={{ bottom: `${place(Math.min(0, period.sales))}%`, height: `${place(Math.abs(period.sales) + bottom)}%` }} />
              {index % every === 0 && <span className={(index / every) % 2 ? "extra" : ""}>{formatPeriod(period.date, monthly)}</span>}
            </div>
          ))}
        </div>
        {shown && active !== null && ( // تفاصيل العمود
          <div className="chart-tip" style={{ insetInlineStart: `clamp(0px, calc(${((active + 0.5) / periods.length) * 100}% - 90px), calc(100% - 180px))` }}>
            <small>{formatPeriod(shown.date, monthly)}</small>
            <p><span>المبيعات</span><b>{formatMoney(shown.sales)}</b></p>
            <p><span>الربح</span><b>{formatMoney(shown.profit)}</b></p>
          </div>
        )}
      </div>
    </div>
  ); // نهاية الواجهة
}; // نهاية المكون

export default SalesChart; // تصدير المكون
