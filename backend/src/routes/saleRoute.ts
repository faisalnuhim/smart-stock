import express from "express"; // إطار العمل
import { createSale, getSales } from "../services/saleService.js"; // دوال البيع
import validateJWT from "../middlewares/validateJWT.js"; // حارس التوكن

const router = express.Router(); // إنشاء راوتر

router.get("/", validateJWT, async (req, res) => { // سجل الفواتير، للمدير والكاشير
  try { // نحاول التنفيذ
    const { statusCode, data } = await getSales(req.user); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

router.post("/", validateJWT, async (req, res) => { // تسجيل بيع، للمدير والكاشير
  try { // نحاول التنفيذ
    const { statusCode, data } = await createSale(req.body ?? {}, req.user); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

export default router; // تصدير الراوتر
