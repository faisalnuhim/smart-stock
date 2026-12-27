import type { Request, Response, NextFunction } from "express"; // أنواع Express
import { readSession } from "../services/session.js"; // فحص الجلسة

const validateJWT = async (req: Request, res: Response, next: NextFunction) => { // حارس الروابط المحمية
  const session = await readSession(req.get("authorization")?.split(" ")[1]); // أخذ التوكن بعد كلمة Bearer وفحصه
  if (typeof session === "string") { // إذا الجلسة مرفوضة
    res.status(401).json(session); // نرجع السبب
    return; // نوقف هنا
  } // نهاية الشرط
  req.user = session; // نحفظ المستخدم في الطلب
  next(); // نكمل للرابط المطلوب
}; // نهاية الدالة

export default validateJWT; // تصدير الحارس
