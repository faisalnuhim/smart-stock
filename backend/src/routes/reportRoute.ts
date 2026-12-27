import express from "express"; // إطار العمل
import { getReport } from "../services/reportService.js"; // دالة التقرير
import validateJWT from "../middlewares/validateJWT.js"; // حارس التوكن
import requireAdmin from "../middlewares/requireAdmin.js"; // حارس المدير

const router = express.Router(); // إنشاء راوتر

router.get("/", validateJWT, requireAdmin, async (req, res) => { // تقرير فترة، للمدير فقط
  try { // نحاول التنفيذ
    const { statusCode, data } = await getReport(req.query.from, req.query.to); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

export default router; // تصدير الراوتر
