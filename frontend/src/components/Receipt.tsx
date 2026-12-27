import { Printer, Undo2 } from "lucide-react"; // الأيقونات
import Dialog from "./Dialog"; // النافذة
import { formatDate, formatMoney, formatQuantity } from "../services/format"; // عرض الأرقام والتاريخ
import { PAYMENT_NAMES, UNIT_NAMES, type Sale } from "../types"; // الأنواع المشتركة

interface Props { // ما تستقبله الفاتورة
  sale: Sale; // بيانات الفاتورة
  closeText: string; // نص زر الإغلاق
  onClose: () => void; // تنفذ عند الإغلاق
  onRefund?: () => void; // تنفذ عند الضغط على إرجاع، وبدونها لا يظهر الزر
} // نهاية الواجهة

const Receipt = ({ sale, closeText, onClose, onRefund }: Props) => ( // الفاتورة، للعرض والطباعة
  <Dialog kind="receipt" title={`فاتورة رقم ${sale.number}`} onClose={onClose}>
    <div className="receipt">
      <p className="receipt-shop">سمارت ستوك</p> {/* يظهر في الطباعة */}
      <p className="receipt-shop">فاتورة رقم {sale.number}</p> {/* الرقم ظاهر على الشاشة في العنوان */}
      <p className="receipt-info">{formatDate(sale.createdAt)}<br />البائع: {sale.cashierName}</p>
      <ul>
        {sale.items.map((item, index) => ( // سطر لكل منتج
          <li key={index}>
            <span><strong>{item.name}</strong>{item.specs && <small>{item.specs}</small>}<small>{formatQuantity(item.quantity)} {UNIT_NAMES[item.unit]} × {formatMoney(item.price)}</small>{item.returned > 0 && <small>رجع منها {formatQuantity(item.returned)}</small>}</span>
            <b>{formatMoney(item.gross)}</b>
          </li>
        ))}
      </ul>
      <dl>
        {sale.discount > 0 && <div><dt>المجموع</dt><dd>{formatMoney(sale.total + sale.discount)}</dd></div>} {/* قبل الخصم */}
        {sale.discount > 0 && <div><dt>الخصم</dt><dd>{formatMoney(-sale.discount)}</dd></div>} {/* إذا فيه خصم */}
        <div><dt>قبل الضريبة</dt><dd>{formatMoney(sale.net)}</dd></div>
        <div><dt>ضريبة القيمة المضافة {sale.vatRate}%</dt><dd>{formatMoney(sale.vat)}</dd></div>
        <div className="sum"><dt>الإجمالي (ريال)</dt><dd>{formatMoney(sale.total)}</dd></div>
        <div><dt>طريقة الدفع</dt><dd>{PAYMENT_NAMES[sale.payment]}</dd></div>
        {sale.payment === "cash" && <div><dt>المستلم</dt><dd>{formatMoney(sale.received)}</dd></div>} {/* للنقدي فقط */}
        {sale.payment === "cash" && <div><dt>الباقي</dt><dd>{formatMoney(sale.change)}</dd></div>} {/* للنقدي فقط */}
      </dl>
      {sale.refunds.map((refund, index) => ( // تفاصيل كل إرجاع
        <div className="refund" key={index}>
          <p><strong>إرجاع</strong><b>{formatMoney(refund.total)}</b></p>
          <small>منها ضريبة {formatMoney(refund.vat)}</small>
          <small>{refund.reason}</small>
          <small>{formatDate(refund.createdAt)}، {refund.userName}</small>
        </div>
      ))}
    </div>
    <div className="buttons">
      <button className="button primary" data-focus onClick={onClose}>{closeText}</button>
      <button className="button" onClick={() => window.print()}><Printer size={18} aria-hidden="true" />طباعة</button>
      {onRefund && sale.items.some((item) => item.returned < item.quantity) && <button className="button" onClick={onRefund}><Undo2 size={18} aria-hidden="true" />إرجاع</button>} {/* إذا بقي شيء يمكن إرجاعه */}
    </div>
  </Dialog>
); // نهاية المكون

export default Receipt; // تصدير المكون
