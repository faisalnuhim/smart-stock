import express from "express"; // إطار العمل
import { createProduct, deleteProduct, getProductImage, getProducts, setProductImage, updateProduct } from "../services/productService.js"; // دوال المنتجات
import { importProducts } from "../services/importService.js"; // الاستيراد من إكسل
import { getImageFromLink } from "../services/imageLink.js"; // تنزيل صورة من رابط
import validateJWT from "../middlewares/validateJWT.js"; // حارس التوكن
import requireAdmin from "../middlewares/requireAdmin.js"; // حارس المدير

const router = express.Router(); // إنشاء راوتر

router.get("/", validateJWT, async (req, res) => { // قائمة المنتجات، للمدير والكاشير
  try { // نحاول التنفيذ
    const { statusCode, data } = await getProducts(req.user.role === "admin"); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

router.post("/", validateJWT, requireAdmin, async (req, res) => { // إضافة منتج، للمدير فقط
  try { // نحاول التنفيذ
    const { statusCode, data } = await createProduct(req.body ?? {}, req.user); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

router.post("/image-link", validateJWT, requireAdmin, async (req, res) => { // تنزيل صورة من رابط، للمدير فقط
  try { // نحاول التنفيذ
    const { statusCode, data } = await getImageFromLink(req.body?.link); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

router.post("/import", validateJWT, requireAdmin, async (req, res) => { // استيراد دفعة منتجات، للمدير فقط
  try { // نحاول التنفيذ
    const { statusCode, data } = await importProducts(req.body?.rows, req.user); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

router.put("/:id/image", validateJWT, requireAdmin, async (req, res) => { // حفظ صورة منتج، للمدير فقط
  try { // نحاول التنفيذ
    const { statusCode, data } = await setProductImage(String(req.params.id), req.body?.image); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

router.put("/:id", validateJWT, requireAdmin, async (req, res) => { // تعديل منتج، للمدير فقط
  try { // نحاول التنفيذ
    const { statusCode, data } = await updateProduct(String(req.params.id), req.body ?? {}); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

router.delete("/:id", validateJWT, requireAdmin, async (req, res) => { // حذف منتج، للمدير فقط
  try { // نحاول التنفيذ
    const { statusCode, data } = await deleteProduct(String(req.params.id)); // استدعاء الدالة
    res.status(statusCode).json(data); // إرسال الرد
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

router.get("/:id/image", async (req, res) => { // صورة المنتج، مفتوح لأن المتصفح لا يرسل التوكن مع الصور
  try { // نحاول التنفيذ
    const image = await getProductImage(req.params.id); // جلب الصورة
    if (!image) { // إذا لا توجد صورة
      res.status(404).json("لا توجد صورة"); // غير موجودة
      return; // نوقف هنا
    } // نهاية الشرط
    res.set("Cache-Control", "public, max-age=31536000, immutable"); // المتصفح يحفظها حتى لا يطلبها كل مرة
    res.type(image.type).send(image.content); // إرسال الصورة
  } catch (err) { // إذا صار خطأ
    console.log(err); // نطبع السبب في التيرمنال
    res.status(500).json("حدث خطأ في السيرفر"); // خطأ من السيرفر
  } // نهاية المحاولة
}); // نهاية الرابط

export default router; // تصدير الراوتر
