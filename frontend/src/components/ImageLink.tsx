import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react"; // أدوات React
import { LoaderCircle } from "lucide-react"; // أيقونة الانتظار
import { apiRequest } from "../services/api"; // دالة الطلبات
import { shrinkImage } from "../services/image"; // تصغير الصورة
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول

interface Props { // ما تستقبله الخانة
  initial?: string; // رابط جاهز نجلبه مباشرة
  onImage: (image: string) => void; // تنفذ بالصورة بعد جلبها وتصغيرها
  onBusy: (busy: boolean) => void; // تنفذ عند بدء الجلب وانتهائه، حتى لا نحفظ قبل وصول الصورة
} // نهاية الواجهة

const ImageLink = ({ initial = "", onImage, onBusy }: Props) => { // خانة رابط صورة: ننزلها ونحفظ نسخة عندنا
  const { token } = useAuth(); // أخذ التوكن
  const [link, setLink] = useState(initial); // الرابط
  const [loading, setLoading] = useState(false); // هل الجلب جاري
  const [error, setError] = useState(""); // خطأ الجلب
  const latest = useRef({ onImage, onBusy }); // آخر نسخة من الدالتين
  const loaded = useRef(""); // آخر رابط جلبناه
  useEffect(() => { latest.current = { onImage, onBusy }; }); // تحديثها مع كل رسم

  const load = useCallback(async (value: string) => { // جلب الصورة
    const url = value.trim(); // بدون فراغات
    if (!url || url === loaded.current) return; // فارغ أو جلبناه من قبل
    loaded.current = url; // نتذكره
    setError(""); // مسح الخطأ السابق
    setLoading(true); // بدأ الجلب
    latest.current.onBusy(true); // منع الحفظ مؤقتًا
    try { // نحاول الجلب
      const data = await apiRequest<string>("/product/image-link", token, "POST", { link: url }); // السيرفر ينزل الصورة
      const image = await shrinkImage(await (await fetch(data)).blob()); // تصغيرها مثل الصور المرفوعة
      if (loaded.current === url) latest.current.onImage(image); // نستخدمها إذا لم يتغير الرابط
    } catch (err) { // إذا صار خطأ
      if (loaded.current === url) { loaded.current = ""; setError((err as Error).message); } // السماح بالمحاولة مرة ثانية
    } finally { // في كل الحالات
      if (loaded.current === url || loaded.current === "") { setLoading(false); latest.current.onBusy(false); } // انتهى الجلب
    } // نهاية المحاولة
  }, [token]); // تتغير مع التوكن فقط

  useEffect(() => { if (initial) load(initial); }, [initial, load]); // رابط كتبه المستخدم للمساعد

  const handleKey = (e: KeyboardEvent) => { // زر Enter يجلب الصورة ولا يحفظ النموذج
    if (e.key !== "Enter") return; // كتابة عادية
    e.preventDefault(); // منع الحفظ
    load(link); // جلب الصورة
  }; // نهاية الدالة

  return ( // واجهة الخانة
    <div className="image-link">
      <label>رابط الصورة (اختياري)
        <input type="url" dir="ltr" placeholder="https://" value={link} onChange={(e) => { setLink(e.target.value); setError(""); }} onKeyDown={handleKey} onBlur={() => load(link)} onPaste={(e) => { const text = e.clipboardData.getData("text"); if (!link && /^https?:/i.test(text.trim())) load(text); }} />
      </label>
      <button type="button" className="button" onClick={() => load(link)} disabled={!link.trim() || loading}>{loading && <LoaderCircle className="spin" size={16} aria-hidden="true" />}{loading ? "جاري الجلب" : "جلب"}</button>
      {error && <p className="error" role="alert">{error}</p>} {/* خطأ الجلب */}
    </div>
  ); // نهاية الواجهة
}; // نهاية المكون

export default ImageLink; // تصدير المكون
