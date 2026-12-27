import jwt from "jsonwebtoken"; // للتحقق من التوكن
import { userModel, type IUser } from "../models/userModel.js"; // نموذج المستخدم

interface TokenData { // محتوى التوكن
  id?: string; // رقم المستخدم
  email?: string; // الإيميل، في التوكنات القديمة فقط
  version?: number; // نسخة كلمة المرور
} // نهاية الواجهة

export const createToken = (user: IUser) => // دالة تنشئ التوكن
  jwt.sign({ id: String(user._id), version: user.passwordVersion }, process.env.JWT_SECRET || "", { expiresIn: "7d" }); // صالح 7 أيام

export const readSession = async (token: string | undefined): Promise<IUser | string> => { // يرجع المستخدم صاحب التوكن، أو رسالة الرفض
  if (!token) return "سجل دخولك أولًا"; // لا يوجد توكن
  let data: TokenData; // محتوى التوكن
  try { // نحاول التحقق
    data = jwt.verify(token, process.env.JWT_SECRET || "") as TokenData; // فك التوكن
  } catch { // إذا التوكن غلط أو منتهي
    return "انتهت الجلسة، سجل دخولك من جديد"; // نرفض
  } // نهاية المحاولة
  if (!data.id && !data.email) return "انتهت الجلسة، سجل دخولك من جديد"; // توكن بدون صاحب
  const user = await userModel.findOne(data.id ? { _id: data.id } : { email: data.email! }).select("-password"); // جلب المستخدم بدون كلمة المرور
  if (!user) return "المستخدم غير موجود"; // محذوف
  if (!user.active) return "هذا الحساب موقوف، راجع المدير"; // أوقفه المدير
  if ((data.version ?? 0) !== user.passwordVersion) return "تغيرت كلمة المرور، سجل دخولك من جديد"; // توكن قبل تغيير الكلمة
  return user; // الجلسة سليمة
}; // نهاية الدالة
