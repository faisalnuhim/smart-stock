import express from "express"; // إطار العمل
import { askAssistant } from "../services/assistantService.js"; // دالة المساعد
import validateJWT from "../middlewares/validateJWT.js"; // حارس التوكن
import requireAdmin from "../middlewares/requireAdmin.js"; // حارس المدير

const router = express.Router(); // إنشاء راوتر

router.post("/", validateJWT, requireAdmin, async (req, res) => { // سؤال المساعد، للمدير فقط
  try { // نحاول التنفيذ
    const { statusCode, data } = await askAssistant(req.body?.messages); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

export default router; // تصدير الراوتر
