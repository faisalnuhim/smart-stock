import { createContext, useContext, useEffect, useRef } from "react"; // أدوات React

export type Topic = "products" | "sales"; // ما الذي تغير: المنتجات أو الفواتير
export interface Live { // قناة التحديث المباشر
  online: boolean; // هل الاتصال شغال
  subscribe: (topic: Topic, listener: () => void) => () => void; // الاشتراك في تغييرات موضوع، ويرجع دالة إلغاء الاشتراك
} // نهاية الواجهة

export const LiveContext = createContext<Live>({ online: true, subscribe: () => () => {} }); // إنشاء الـ Context

export const useLive = (topics: Topic[], onChange: () => void) => { // تنفيذ دالة كلما تغير أحد المواضيع في أي جهاز
  const { subscribe } = useContext(LiveContext); // دالة الاشتراك
  const latest = useRef(onChange); // آخر نسخة من الدالة
  useEffect(() => { latest.current = onChange; }); // تحديثها مع كل رسم
  const names = topics.join(); // المواضيع كنص ثابت

  useEffect(() => { // الاشتراك عند فتح الصفحة
    let timer = 0; // مؤقت يجمع التغييرات المتقاربة
    const listener = () => { // عند وصول إشارة
      clearTimeout(timer); // إلغاء الطلب السابق
      timer = window.setTimeout(() => latest.current(), 150); // طلب واحد بدل عدة طلبات
    }; // نهاية الدالة
    const stops = names.split(",").map((topic) => subscribe(topic as Topic, listener)); // الاشتراك في كل موضوع
    return () => { // عند إغلاق الصفحة
      clearTimeout(timer); // إلغاء المؤقت
      stops.forEach((stop) => stop()); // إلغاء الاشتراك
    }; // نهاية الإغلاق
  }, [subscribe, names]); // يعاد إذا تغيرت المواضيع
}; // نهاية الدالة
