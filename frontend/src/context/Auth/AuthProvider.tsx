import { useState, type ReactNode } from "react"; // الحالة ونوع العناصر
import { AuthContext, type User } from "./AuthContext"; // الـ Context ونوع المستخدم

interface Session { // بيانات الجلسة
  token: string; // التوكن
  user: User; // المستخدم
} // نهاية الواجهة

const readSession = (): Session | null => { // قراءة الجلسة المحفوظة في المتصفح
  try { // نحاول القراءة
    return JSON.parse(localStorage.getItem("session") ?? "null"); // تحويل النص إلى بيانات
  } catch { // إذا البيانات تالفة
    return null; // كأنه لم يسجل دخول
  } // نهاية المحاولة
}; // نهاية الدالة

const AuthProvider = ({ children }: { children: ReactNode }) => { // يغلف التطبيق ويوفر بيانات الدخول
  const [session, setSession] = useState(readSession); // الجلسة الحالية

  const login = (token: string, user: User) => { // عند نجاح الدخول
    localStorage.setItem("session", JSON.stringify({ token, user })); // حفظ الجلسة في المتصفح
    setSession({ token, user }); // تحديث الحالة
  }; // نهاية الدالة

  const logout = () => { // عند الخروج
    localStorage.removeItem("session"); // حذف الجلسة
    setSession(null); // تفريغ الحالة
  }; // نهاية الدالة

  return ( // ما يعرضه المكون
    <AuthContext.Provider value={{ token: session?.token ?? null, user: session?.user ?? null, login, logout }}> {/* مشاركة البيانات */}
      {children} {/* باقي التطبيق */}
    </AuthContext.Provider> // نهاية المزود
  ); // نهاية العرض
}; // نهاية المكون

export default AuthProvider; // تصدير المكون
