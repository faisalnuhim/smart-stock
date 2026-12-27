import { useEffect, useState } from "react"; // أدوات React
import Notice from "./Notice"; // رسالة القائمة الفارغة
import Skeleton from "./Skeleton"; // هيكل التحميل
import { apiRequest } from "../services/api"; // دالة الطلبات
import { formatDate, formatQuantity } from "../services/format"; // عرض الأرقام والتاريخ
import { useLive } from "../context/Live/LiveContext"; // التحديث المباشر
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول
import { MOVEMENT_NAMES, UNIT_NAMES, type Movement } from "../types"; // الأنواع المشتركة

const MovementList = ({ productId }: { productId?: string }) => { // سجل الحركات، لكل المنتجات أو لمنتج واحد
  const { token } = useAuth(); // أخذ التوكن
  const [movements, setMovements] = useState<Movement[]>([]); // قائمة الحركات
  const [loading, setLoading] = useState(true); // هل التحميل جاري
  const [error, setError] = useState(""); // خطأ التحميل
  const [attempt, setAttempt] = useState(0); // رقم محاولة التحميل
  useLive(["products"], () => setAttempt((current) => current + 1)); // تحديث البيانات إذا تغيرت في أي جهاز

  useEffect(() => { // عند فتح السجل
    apiRequest<Movement[]>(productId ? `/stock?product=${productId}` : "/stock", token) // طلب الحركات
      .then((list) => { setMovements(list); setError(""); }) // حفظها في الحالة
      .catch((err: Error) => setError(err.message)) // عرض الخطأ
      .finally(() => setLoading(false)); // انتهى التحميل
  }, [token, productId, attempt]); // يعاد إذا ضغط المستخدم إعادة المحاولة

  const retry = () => { // إعادة التحميل بعد الخطأ
    setError(""); // مسح الخطأ
    setLoading(true); // إظهار هيكل التحميل
    setAttempt((current) => current + 1); // محاولة جديدة
  }; // نهاية الدالة

  if (loading) return <Skeleton />; // أثناء التحميل
  if (error) return <Notice text={error} action="إعادة المحاولة" onAction={retry} />; // خطأ التحميل
  if (movements.length === 0) return <Notice text="لا توجد حركات مسجلة" />; // السجل فارغ

  return ( // واجهة السجل
    <>
      <table className="movements">
        <thead><tr><th>المنتج</th><th>الحركة</th><th>التغيير</th><th>الكمية بعدها</th><th>التاريخ</th><th>نفذها</th></tr></thead>
        <tbody>
          {movements.map((movement) => ( // صف لكل حركة
            <tr key={movement.id}>
              <td className="name"><strong>{movement.name}</strong>{movement.specs && <small>{movement.specs}</small>}</td>
              <td className="type">{MOVEMENT_NAMES[movement.type]}{movement.saleNumber && ` فاتورة ${movement.saleNumber}`}{movement.reason && <small>{movement.reason}</small>}</td>
              <td className="change"><strong><bdi dir="ltr">{movement.change > 0 ? "+" : "−"}{formatQuantity(Math.abs(movement.change))}</bdi></strong></td>
              <td className="after">{formatQuantity(movement.after)} {UNIT_NAMES[movement.unit]}</td>
              <td className="date">{formatDate(movement.createdAt)}</td>
              <td className="user">{movement.userName}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {movements.length === 200 && <p className="pos-more">تظهر آخر 200 حركة.</p>}
    </>
  ); // نهاية الواجهة
}; // نهاية المكون

export default MovementList; // تصدير المكون
