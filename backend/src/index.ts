import dotenv from "dotenv"; // مكتبة تقرأ ملف .env
import express from "express"; // إطار عمل السيرفر
import mongoose from "mongoose"; // للتعامل مع MongoDB
import cors from "cors"; // تسمح للفرونت يتصل بالسيرفر
import userRoute from "./routes/userRoute.js"; // روابط المستخدم
import categoryRoute from "./routes/categoryRoute.js"; // روابط التصنيفات
import productRoute from "./routes/productRoute.js"; // روابط المنتجات
import saleRoute from "./routes/saleRoute.js"; // روابط البيع
import stockRoute from "./routes/stockRoute.js"; // روابط المخزون
import reportRoute from "./routes/reportRoute.js"; // روابط التقارير
import assistantRoute from "./routes/assistantRoute.js"; // روابط المساعد
import { startLive } from "./services/live.js"; // التحديث المباشر
import { ensureAdmin } from "./services/userService.js"; // تجهيز أول مدير

dotenv.config(); // تحميل المتغيرات من .env

for (const name of ["MONGO_URI", "JWT_SECRET"]) { // الإعدادات الضرورية
  if (!process.env[name]) { // إذا الإعداد ناقص
    console.log(`الإعداد ${name} غير موجود في ملف .env`); // نوضح السبب
    process.exit(1); // نوقف التشغيل
  } // نهاية الشرط
} // نهاية الفحص

const app = express(); // إنشاء التطبيق
const port = 5000; // رقم المنفذ

app.use(express.json({ limit: "1mb" })); // قراءة البيانات القادمة بصيغة JSON، والحد يكفي لصورة المنتج
app.use(cors()); // تفعيل CORS
app.use("/user", userRoute); // كل روابط المستخدم تبدأ بـ /user
app.use("/category", categoryRoute); // كل روابط التصنيفات تبدأ بـ /category
app.use("/product", productRoute); // كل روابط المنتجات تبدأ بـ /product
app.use("/sale", saleRoute); // كل روابط البيع تبدأ بـ /sale
app.use("/stock", stockRoute); // كل روابط المخزون تبدأ بـ /stock
app.use("/report", reportRoute); // روابط التقارير تبدأ بـ /report
app.use("/assistant", assistantRoute); // روابط المساعد تبدأ بـ /assistant

mongoose // نبدأ الاتصال بقاعدة البيانات
  .connect(process.env.MONGO_URI || "") // رابط القاعدة من .env
  .then(async () => { // إذا نجح الاتصال
    console.log("Mongo connected!"); // رسالة نجاح
    await ensureAdmin(); // التأكد من وجود مدير
    startLive(app.listen(port, () => console.log(`Server on ${port}`))); // تشغيل السيرفر ومعه التحديث المباشر
  }) // نهاية حالة النجاح
  .catch((err) => console.log("Failed to connect!", err)); // إذا فشل الاتصال
