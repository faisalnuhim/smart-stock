import express from "express"; // إطار العمل
import { createUser, getUsers, login } from "../services/userService.js"; // دوال المستخدمين
import validateJWT from "../middlewares/validateJWT.js"; // حارس التوكن
import requireAdmin from "../middlewares/requireAdmin.js"; // حارس المدير

const router = express.Router(); // إنشاء راوتر

router.post("/login", async (req, res) => { // رابط الدخول، مفتوح للجميع
  try { // نحاول التنفيذ
    const { statusCode, data } = await login(req.body ?? {}); // استدعاء دالة الدخول
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

router.get("/me", validateJWT, (req, res) => { // بيانات المستخدم الحالي
  res.status(200).json(req.user); // يرجع بيانات المستخدم
}); // نهاية الرابط

router.get("/", validateJWT, requireAdmin, async (req, res) => { // قائمة المستخدمين، للمدير فقط
  try { // نحاول التنفيذ
    const { statusCode, data } = await getUsers(); // جلب المستخدمين
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

router.post("/", validateJWT, requireAdmin, async (req, res) => { // إضافة مستخدم، للمدير فقط
  try { // نحاول التنفيذ
    const { statusCode, data } = await createUser(req.body ?? {}); // إنشاء الحساب
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

export default router; // تصدير الراوتر
