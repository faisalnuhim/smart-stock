import { useState, type ChangeEvent } from "react"; // أدوات React
import ImageLink from "./ImageLink"; // خانة رابط الصورة
import { shrinkImage } from "../services/image"; // تصغير الصورة

interface Props { // ما تستقبله الخانة
  image: string | undefined; // الصورة المختارة
  initial: string; // رابط ذكره المستخدم للمساعد
  onImage: (image: string) => void; // تنفذ بالصورة بعد تجهيزها
  onBusy: (busy: boolean) => void; // تنفذ عند بدء جلب الرابط وانتهائه
} // نهاية الواجهة

const DraftImage = ({ image, initial, onImage, onBusy }: Props) => { // صورة المنتج داخل بطاقة التأكيد: من رابط أو من الجهاز
  const [error, setError] = useState(""); // خطأ قراءة الملف

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => { // عند اختيار صورة من الجهاز
    const file = e.target.files?.[0]; // أول ملف
    e.target.value = ""; // يسمح باختيار نفس الملف مرة ثانية
    if (!file) return; // لم يختر شيئًا
    setError(""); // مسح الخطأ السابق
    try { // نحاول القراءة
      onImage(await shrinkImage(file)); // تصغيرها
    } catch (err) { // إذا صار خطأ
      setError((err as Error).message); // عرض الخطأ
    } // نهاية المحاولة
  }; // نهاية الدالة

  return ( // واجهة الخانة
    <div className="draft-image">
      {image && <img src={image} alt="صورة المنتج" />} {/* معاينة */}
      <div>
        <ImageLink initial={initial} onImage={onImage} onBusy={onBusy} />
        <label className="file">{image ? "تغييرها من الجهاز" : "أو اختر صورة من الجهاز"}<input type="file" accept="image/*" onChange={handleFile} /></label>
        {error && <p className="error" role="alert">{error}</p>} {/* خطأ الملف */}
      </div>
    </div>
  ); // نهاية الواجهة
}; // نهاية المكون

export default DraftImage; // تصدير المكون
