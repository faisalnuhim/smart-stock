import bcrypt from "bcrypt"; // لتشفير كلمة المرور
import jwt from "jsonwebtoken"; // لإنشاء التوكن
import { userModel, USER_ROLES, type IUser, type UserRole } from "../models/userModel.js"; // نموذج المستخدم

const MIN_PASSWORD = 8; // أقل طول لكلمة المرور

interface LoginParams { // بيانات الدخول
  email: string; // الإيميل
  password: string; // كلمة المرور
} // نهاية الواجهة

interface CreateUserParams extends LoginParams { // بيانات الحساب الجديد = الدخول + الاسم والصلاحية
  firstName: string; // الاسم الأول
  lastName: string; // اسم العائلة
  role: UserRole; // الصلاحية
} // نهاية الواجهة

const generateJWT = (email: string) => // دالة تنشئ التوكن
  jwt.sign({ email }, process.env.JWT_SECRET || "", { expiresIn: "7d" }); // صالح 7 أيام

const publicUser = (user: IUser) => ({ // بيانات المستخدم بدون كلمة المرور
  id: String(user._id), // الرقم المعرف
  firstName: user.firstName, // الاسم الأول
  lastName: user.lastName, // اسم العائلة
  email: user.email, // الإيميل
  role: user.role, // الصلاحية
}); // نهاية الدالة

export const createUser = async ({ firstName, lastName, email, password, role }: CreateUserParams) => { // المدير ينشئ حسابًا
  if (!firstName || !lastName || !email || !password || !role) { // إذا فيه حقل ناقص
    return { statusCode: 400, data: "كل الحقول مطلوبة" }; // نرجع خطأ
  } // نهاية الشرط
  if (password.length < MIN_PASSWORD) { // إذا كلمة المرور قصيرة
    return { statusCode: 400, data: `كلمة المرور يجب ألا تقل عن ${MIN_PASSWORD} أحرف` }; // نرجع خطأ
  } // نهاية الشرط
  if (!USER_ROLES.includes(role)) { // إذا الصلاحية غير معروفة
    return { statusCode: 400, data: "الصلاحية غير صحيحة" }; // نرجع خطأ
  } // نهاية الشرط
  const cleanEmail = email.trim().toLowerCase(); // توحيد شكل الإيميل
  const existing = await userModel.findOne({ email: cleanEmail }); // البحث عن الإيميل
  if (existing) { // إذا مسجل من قبل
    return { statusCode: 400, data: "هذا الإيميل مسجل من قبل" }; // نرجع خطأ
  } // نهاية الشرط
  const hash = await bcrypt.hash(password, 10); // تشفير كلمة المرور
  const user = await userModel.create({ firstName, lastName, email: cleanEmail, password: hash, role }); // حفظ المستخدم
  return { statusCode: 201, data: publicUser(user) }; // نرجع بيانات الحساب الجديد
}; // نهاية إنشاء الحساب

export const login = async ({ email, password }: LoginParams) => { // تسجيل الدخول
  if (!email || !password) { // إذا فيه حقل ناقص
    return { statusCode: 400, data: "الإيميل وكلمة المرور مطلوبان" }; // نرجع خطأ
  } // نهاية الشرط
  const user = await userModel.findOne({ email: email.trim().toLowerCase() }); // البحث عن المستخدم
  const match = user && (await bcrypt.compare(password, user.password)); // مقارنة كلمة المرور
  if (!user || !match) { // إذا الإيميل أو كلمة المرور غلط
    return { statusCode: 400, data: "الإيميل أو كلمة المرور غير صحيحة" }; // رسالة موحدة للأمان
  } // نهاية الشرط
  return { statusCode: 200, data: { token: generateJWT(user.email), user: publicUser(user) } }; // نرجع التوكن وبيانات المستخدم
}; // نهاية الدخول

export const getUsers = async () => { // جلب كل المستخدمين
  const users = await userModel.find().sort({ _id: 1 }); // من الأقدم إلى الأحدث
  return { statusCode: 200, data: users.map(publicUser) }; // بدون كلمات المرور
}; // نهاية الدالة

export const ensureAdmin = async () => { // تجهيز أول مدير عند تشغيل السيرفر
  if (await userModel.exists({ role: "admin" })) return; // فيه مدير، لا نغير شيئًا
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase(); // إيميل المدير من .env
  const password = process.env.ADMIN_PASSWORD; // كلمة مرور المدير من .env
  if (!email || !password || password.length < MIN_PASSWORD) { // إذا البيانات ناقصة أو قصيرة
    console.log(`لا يوجد مدير: أضف ADMIN_EMAIL و ADMIN_PASSWORD (${MIN_PASSWORD} أحرف أو أكثر) في ملف .env`); // تنبيه
    return; // نوقف هنا
  } // نهاية الشرط
  const hash = await bcrypt.hash(password, 10); // تشفير كلمة المرور
  await userModel.updateOne( // نحدث الحساب أو ننشئه
    { email }, // الحساب الذي له هذا الإيميل
    { $set: { password: hash, role: "admin" }, $setOnInsert: { firstName: "مدير", lastName: "المتجر" } }, // يصبح مديرًا
    { upsert: true }, // إذا غير موجود ننشئه
  ); // نهاية التحديث
  console.log("تم تجهيز حساب المدير"); // رسالة نجاح
}; // نهاية الدالة
