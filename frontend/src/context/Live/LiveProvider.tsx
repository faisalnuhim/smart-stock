import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"; // أدوات React
import { io } from "socket.io-client"; // مكتبة التحديث المباشر
import { BASE_URL } from "../../constants/baseUrl"; // رابط الباك اند
import { apiRequest } from "../../services/api"; // دالة الطلبات
import { useAuth, type User } from "../Auth/AuthContext"; // بيانات الدخول
import { LiveContext, type Topic } from "./LiveContext"; // الـ Context

const LiveProvider = ({ children }: { children: ReactNode }) => { // يفتح اتصالًا مباشرًا مع السيرفر طوال فترة الدخول
  const { token, login } = useAuth(); // التوكن ودالة حفظ الدخول
  const [online, setOnline] = useState(true); // هل الاتصال شغال
  const listeners = useRef(new Map<Topic, Set<() => void>>()); // المشتركون في كل موضوع
  const saveLogin = useRef(login); // آخر نسخة من دالة الدخول
  useEffect(() => { saveLogin.current = login; }); // تحديثها مع كل رسم

  const subscribe = useCallback((topic: Topic, listener: () => void) => { // اشتراك صفحة في موضوع
    const group = listeners.current.get(topic) ?? new Set(); // مشتركو الموضوع
    group.add(listener); // إضافة المشترك
    listeners.current.set(topic, group); // حفظ المجموعة
    return () => { group.delete(listener); }; // دالة إلغاء الاشتراك
  }, []); // لا تتغير

  useEffect(() => { // عند تسجيل الدخول أو تغير التوكن
    if (!token) return; // لا نتصل قبل الدخول
    const socket = io(BASE_URL, { auth: { token } }); // فتح الاتصال
    let lost = false; // هل انقطع الاتصال من قبل
    let timer = 0; // مؤقت فحص الحساب
    const tell = (topic: Topic) => listeners.current.get(topic)?.forEach((listener) => listener()); // إخبار المشتركين

    const checkAccount = () => { // فحص الحساب بعد تغييره من المدير
      clearTimeout(timer); // إلغاء الفحص السابق
      timer = window.setTimeout(() => { // ننتظر لحظة، فإذا غيّرنا كلمتنا من هنا يصل التوكن الجديد ويلغى هذا الفحص
        apiRequest<User>("/user/me", token).then((user) => { // الحساب سليم
          saveLogin.current(token, user); // تحديث الاسم إن تغير
          if (!socket.active) socket.connect(); // إعادة الاتصال إذا كان مرفوضًا
        }).catch(() => {}); // وإذا توقف الحساب يخرج تلقائيًا
      }, 1000); // ثانية واحدة
    }; // نهاية الدالة

    socket.on("connect", () => { // نجح الاتصال
      setOnline(true); // إخفاء التنبيه
      if (lost) { tell("products"); tell("sales"); } // نحدث كل شيء فاتنا أثناء الانقطاع
      lost = false; // رجع الاتصال
    }); // نهاية النجاح
    socket.on("disconnect", () => { lost = true; setOnline(false); }); // انقطع الاتصال
    socket.on("connect_error", () => { // تعذر الاتصال
      lost = true; // نتذكر الانقطاع
      setOnline(false); // إظهار التنبيه
      if (!socket.active) checkAccount(); // السيرفر رفض الجلسة، نفحص الحساب
    }); // نهاية الخطأ
    socket.on("products", () => tell("products")); // تغيرت المنتجات أو الكميات
    socket.on("sales", () => tell("sales")); // تغيرت الفواتير
    socket.on("account", checkAccount); // تغير هذا الحساب
    return () => { // عند الخروج
      clearTimeout(timer); // إلغاء الفحص
      socket.disconnect(); // إغلاق الاتصال
      setOnline(true); // نبدأ من جديد مع الدخول القادم
    }; // نهاية الخروج
  }, [token]); // يعاد مع كل توكن

  const value = useMemo(() => ({ online, subscribe }), [online, subscribe]); // القيمة المشتركة
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>; // مشاركتها مع كل الصفحات
}; // نهاية المكون

export default LiveProvider; // تصدير المكون
