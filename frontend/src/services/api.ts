import { BASE_URL } from "../constants/baseUrl"; // رابط الباك اند

export const apiRequest = async <T>(path: string, token: string | null, method = "GET", body?: unknown): Promise<T> => { // دالة موحدة لكل الطلبات
  let response: Response; // رد السيرفر
  try { // نحاول الاتصال
    response = await fetch(`${BASE_URL}${path}`, { // إرسال الطلب
      method, // نوع الطلب
      headers: { // معلومات الطلب
        "Content-Type": "application/json", // البيانات بصيغة JSON
        ...(token ? { Authorization: `Bearer ${token}` } : {}), // إرفاق التوكن إن وجد
      }, // نهاية المعلومات
      ...(body ? { body: JSON.stringify(body) } : {}), // البيانات المرسلة إن وجدت
    }); // نهاية الطلب
  } catch { // إذا السيرفر ما رد
    throw new Error("تعذر الاتصال بالسيرفر"); // رسالة الاتصال
  } // نهاية المحاولة
  if (response.status === 401 && token) { // إذا انتهت الجلسة
    localStorage.clear(); // حذف بيانات الدخول
    window.location.assign("/login"); // الرجوع لصفحة الدخول
  } // نهاية الشرط
  const data = await response.json().catch(() => null); // قراءة الرد
  if (!response.ok) throw new Error(typeof data === "string" ? data : "حدث خطأ غير متوقع"); // رسالة الخطأ
  return data as T; // نرجع البيانات
}; // نهاية الدالة
