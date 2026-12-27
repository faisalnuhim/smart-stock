import express from "express"; // إطار العمل
import { changePassword, createUser, getUsers, login, publicUser, resetPassword, setActive, updateUser } from "../services/userService.js"; // دوال المستخدمين
import validateJWT from "../middlewares/validateJWT.js"; // حارس التوكن
import requireAdmin from "../middlewares/requireAdmin.js"; // حارس المدير

const router = express.Router(); // إنشاء راوتر

router.post("/login", async (req, res) => { // رابط الدخول، مفتوح للجميع
  try { // نحاول التنفيذ
    const { statusCode, data } = await login(req.body ?? {}, req.ip ?? ""); // استدعاء دالة الدخول
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

router.get("/me", validateJWT, (req, res) => { // بيانات المستخدم الحالي
  res.status(200).json(publicUser(req.user)); // يرجع بيانات المستخدم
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

router.put("/me/password", validateJWT, async (req, res) => { // تغيير كلمة مروري، للجميع
  try { // نحاول التنفيذ
    const { statusCode, data } = await changePassword(req.body ?? {}, req.user); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

router.put("/:id", validateJWT, requireAdmin, async (req, res) => { // تعديل الاسم أو الإيميل، للمدير فقط
  try { // نحاول التنفيذ
    const { statusCode, data } = await updateUser(String(req.params.id), req.body ?? {}); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

router.put("/:id/password", validateJWT, requireAdmin, async (req, res) => { // كلمة مرور جديدة لموظف، للمدير فقط
  try { // نحاول التنفيذ
    const { statusCode, data } = await resetPassword(String(req.params.id), req.body?.password, req.user); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

router.put("/:id/active", validateJWT, requireAdmin, async (req, res) => { // إيقاف حساب أو تشغيله، للمدير فقط
  try { // نحاول التنفيذ
    const { statusCode, data } = await setActive(String(req.params.id), req.body?.active, req.user); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

export default router; // تصدير الراوتر
