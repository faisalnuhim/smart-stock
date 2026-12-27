import express from "express"; // إطار العمل
import { createCategory, deleteCategory, getCategories, updateCategory } from "../services/categoryService.js"; // دوال التصنيفات
import validateJWT from "../middlewares/validateJWT.js"; // حارس التوكن
import requireAdmin from "../middlewares/requireAdmin.js"; // حارس المدير

const router = express.Router(); // إنشاء راوتر

router.get("/", validateJWT, async (req, res) => { // قائمة التصنيفات، للمدير والكاشير
  try { // نحاول التنفيذ
    const { statusCode, data } = await getCategories(); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

router.post("/", validateJWT, requireAdmin, async (req, res) => { // إضافة تصنيف، للمدير فقط
  try { // نحاول التنفيذ
    const { statusCode, data } = await createCategory(req.body?.name); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

router.put("/:id", validateJWT, requireAdmin, async (req, res) => { // تعديل تصنيف، للمدير فقط
  try { // نحاول التنفيذ
    const { statusCode, data } = await updateCategory(String(req.params.id), req.body?.name); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

router.delete("/:id", validateJWT, requireAdmin, async (req, res) => { // حذف تصنيف، للمدير فقط
  try { // نحاول التنفيذ
    const { statusCode, data } = await deleteCategory(String(req.params.id)); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

export default router; // تصدير الراوتر
