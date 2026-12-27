import { Printer } from "lucide-react"; // أيقونة الطباعة
import Dialog from "./Dialog"; // النافذة
import { formatDate, formatMoney, formatQuantity } from "../services/format"; // عرض الأرقام والتاريخ
import { PAYMENT_NAMES, UNIT_NAMES, type Sale } from "../types"; // الأنواع المشتركة

interface Props { // ما تستقبله الفاتورة
  sale: Sale; // بيانات الفاتورة
  closeText: string; // نص زر الإغلاق
  onClose: () => void; // تنفذ عند الإغلاق
} // نهاية الواجهة

const Receipt = ({ sale, closeText, onClose }: Props) => ( // الفاتورة، للعرض والطباعة
  <Dialog kind="receipt" title={`فاتورة رقم ${sale.number}`} onClose={onClose}>
    <div className="receipt">
      <p className="receipt-shop">سمارت ستوك</p> {/* يظهر في الطباعة */}
      <p className="receipt-shop">فاتورة رقم {sale.number}</p> {/* الرقم ظاهر على الشاشة في العنوان */}
      <p className="receipt-info">{formatDate(sale.createdAt)}<br />البائع: {sale.cashierName}</p>
      <ul>
        {sale.items.map((item, index) => ( // سطر لكل منتج
          <li key={index}>
            <span><strong>{item.name}</strong>{item.specs && <small>{item.specs}</small>}<small>{formatQuantity(item.quantity)} {UNIT_NAMES[item.unit]} × {formatMoney(item.price)}</small></span>
            <b>{formatMoney(item.total)}</b>
          </li>
        ))}
      </ul>
      <dl>
        <div><dt>قبل الضريبة</dt><dd>{formatMoney(sale.net)}</dd></div>
        <div><dt>ضريبة القيمة المضافة {sale.vatRate}%</dt><dd>{formatMoney(sale.vat)}</dd></div>
        <div className="sum"><dt>الإجمالي (ريال)</dt><dd>{formatMoney(sale.total)}</dd></div>
        <div><dt>طريقة الدفع</dt><dd>{PAYMENT_NAMES[sale.payment]}</dd></div>
        {sale.payment === "cash" && <div><dt>المستلم</dt><dd>{formatMoney(sale.received)}</dd></div>} {/* للنقدي فقط */}
        {sale.payment === "cash" && <div><dt>الباقي</dt><dd>{formatMoney(sale.change)}</dd></div>} {/* للنقدي فقط */}
      </dl>
    </div>
    <div className="buttons">
      <button className="button primary" data-focus onClick={onClose}>{closeText}</button>
      <button className="button" onClick={() => window.print()}><Printer size={18} aria-hidden="true" />طباعة</button>
    </div>
  </Dialog>
); // نهاية المكون

export default Receipt; // تصدير المكون
