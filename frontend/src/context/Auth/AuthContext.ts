import { createContext, useContext } from "react"; // أدوات الـ Context

export interface User { // بيانات المستخدم
  id: string; // الرقم المعرف
  firstName: string; // الاسم الأول
  lastName: string; // اسم العائلة
  email: string; // الإيميل
  role: "admin" | "cashier"; // الصلاحية: مدير أو كاشير
  active: boolean; // هل الحساب شغال
} // نهاية الواجهة

interface AuthContextType { // البيانات المشتركة بين الصفحات
  token: string | null; // التوكن، أو null إذا ما سجل دخول
  user: User | null; // المستخدم الحالي
  login: (token: string, user: User) => void; // دالة حفظ الدخول
  logout: () => void; // دالة الخروج
} // نهاية الواجهة

export const AuthContext = createContext<AuthContextType>({ // إنشاء الـ Context
  token: null, // القيمة الافتراضية للتوكن
  user: null, // لا يوجد مستخدم مبدئيًا
  login: () => {}, // دالة فاضية مبدئيًا
  logout: () => {}, // دالة فاضية مبدئيًا
}); // نهاية الإنشاء

export const useAuth = () => useContext(AuthContext); // اختصار لاستخدام الـ Context
