import express from "express"; // إطار العمل
import { addStock, correctStock, getMovements } from "../services/stockService.js"; // دوال المخزون
import validateJWT from "../middlewares/validateJWT.js"; // حارس التوكن
import requireAdmin from "../middlewares/requireAdmin.js"; // حارس المدير

const router = express.Router(); // إنشاء راوتر

router.get("/", validateJWT, requireAdmin, async (req, res) => { // سجل الحركات، للمدير فقط
  try { // نحاول التنفيذ
    const { statusCode, data } = await getMovements(req.query.product); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

router.post("/:id/add", validateJWT, requireAdmin, async (req, res) => { // إضافة بضاعة، للمدير فقط
  try { // نحاول التنفيذ
    const { statusCode, data } = await addStock(String(req.params.id), req.body ?? {}, req.user); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

router.post("/:id/correct", validateJWT, requireAdmin, async (req, res) => { // تصحيح الكمية، للمدير فقط
  try { // نحاول التنفيذ
    const { statusCode, data } = await correctStock(String(req.params.id), req.body ?? {}, req.user); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

export default router; // تصدير الراوتر
