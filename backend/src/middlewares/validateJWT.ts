import type { Request, Response, NextFunction } from "express"; // أنواع Express
import jwt from "jsonwebtoken"; // للتحقق من التوكن
import { userModel } from "../models/userModel.js"; // نموذج المستخدم

const validateJWT = async (req: Request, res: Response, next: NextFunction) => { // حارس الروابط المحمية
  const token = req.get("authorization")?.split(" ")[1]; // أخذ التوكن بعد كلمة Bearer
  if (!token) { // إذا ما فيه توكن
    res.status(401).json("سجل دخولك أولًا"); // نرفض الطلب
    return; // نوقف هنا
  } // نهاية الشرط
  try { // نحاول التحقق
    const payload = jwt.verify(token, process.env.JWT_SECRET || "") as { email: string; version?: number }; // فك التوكن
    const user = await userModel.findOne({ email: payload.email }).select("-password"); // جلب المستخدم بدون كلمة المرور
    if (!user) { // إذا المستخدم غير موجود
      res.status(401).json("المستخدم غير موجود"); // نرفض الطلب
      return; // نوقف هنا
    } // نهاية الشرط
    if (!user.active) { // إذا أوقف المدير الحساب
      res.status(401).json("هذا الحساب موقوف، راجع المدير"); // نرفض الطلب
      return; // نوقف هنا
    } // نهاية الشرط
    if ((payload.version ?? 0) !== user.passwordVersion) { // إذا تغيرت كلمة المرور بعد هذا الدخول
      res.status(401).json("تغيرت كلمة المرور، سجل دخولك من جديد"); // نرفض الطلب
      return; // نوقف هنا
    } // نهاية الشرط
    req.user = user; // نحفظ المستخدم في الطلب
    next(); // نكمل للرابط المطلوب
  } catch { // إذا التوكن غلط أو منتهي
    res.status(401).json("انتهت الجلسة، سجل دخولك من جديد"); // نرفض الطلب
  } // نهاية المحاولة
}; // نهاية الدالة

export default validateJWT; // تصدير الحارس
