import type { Request, Response, NextFunction } from "express"; // أنواع Express

const requireAdmin = (req: Request, res: Response, next: NextFunction) => { // حارس روابط المدير، يأتي بعد validateJWT
  if (req.user?.role !== "admin") { // إذا المستخدم ليس مديرًا
    res.status(403).json("هذه العملية للمدير فقط"); // نرفض الطلب
    return; // نوقف هنا
  } // نهاية الشرط
  next(); // مدير، نكمل للرابط المطلوب
}; // نهاية الدالة

export default requireAdmin; // تصدير الحارس
