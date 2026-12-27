import bcrypt from "bcrypt"; // لتشفير كلمة المرور
import mongoose from "mongoose"; // لفحص الرقم المعرف
import { userModel, USER_ROLES, type IUser, type UserRole } from "../models/userModel.js"; // نموذج المستخدم
import { notifyUser } from "./live.js"; // التحديث المباشر
import { createToken } from "./session.js"; // إنشاء التوكن
import { clearAttempts, clearEmail, tryAttempt } from "./loginGuard.js"; // حماية من التخمين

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

const checkPassword = (password: unknown) => { // فحص كلمة مرور جديدة، يرجع رسالة الخطأ أو نصًا فارغًا
  if (typeof password !== "string" || password.length < MIN_PASSWORD) return `كلمة المرور يجب ألا تقل عن ${MIN_PASSWORD} أحرف`; // قصيرة
  if (Buffer.byteLength(password) > 72) return "كلمة المرور طويلة، اختر كلمة أقصر"; // أداة التشفير لا تقرأ أكثر من هذا
  return ""; // سليمة
}; // نهاية الدالة

const savePassword = async (user: IUser, password: string) => { // حفظ كلمة مرور جديدة
  user.password = await bcrypt.hash(password, 10); // تشفيرها
  user.passwordVersion += 1; // إيقاف الجلسات القديمة
  await user.save(); // حفظ التغيير
  notifyUser(user._id); // أجهزته القديمة تخرج فورًا
}; // نهاية الدالة

const checkPerson = async (firstName: unknown, lastName: unknown, email: unknown, currentId?: string) => { // فحص الاسم والإيميل، يرجع رسالة الخطأ أو نصًا فارغًا
  for (const value of [firstName, lastName, email]) { // المرور على الحقول
    if (typeof value !== "string" || !value.trim()) return "كل الحقول مطلوبة"; // حقل ناقص
    if (value.trim().length > 100) return "النص بحد أقصى 100 حرف"; // نص طويل
  } // نهاية المرور
  const cleanEmail = String(email).trim().toLowerCase(); // توحيد شكل الإيميل
  if (!/^[^\s@]+@[^\s@]+$/.test(cleanEmail)) return "الإيميل غير صحيح"; // ليس بشكل إيميل
  const existing = await userModel.findOne({ email: cleanEmail }); // البحث عن الإيميل
  if (existing && String(existing._id) !== currentId) return "هذا الإيميل مسجل من قبل"; // مستخدم لحساب آخر
  return ""; // البيانات سليمة
}; // نهاية الدالة

const waitMessage = (minutes: number) => ({ statusCode: 429, data: `محاولات كثيرة، حاول بعد ${minutes} دقيقة` }); // رد التوقف المؤقت

export const publicUser = (user: IUser) => ({ // بيانات المستخدم بدون كلمة المرور
  id: String(user._id), // الرقم المعرف
  firstName: user.firstName, // الاسم الأول
  lastName: user.lastName, // اسم العائلة
  email: user.email, // الإيميل
  role: user.role, // الصلاحية
  active: user.active, // هل الحساب شغال
}); // نهاية الدالة

export const createUser = async ({ firstName, lastName, email, password, role }: CreateUserParams) => { // المدير ينشئ حسابًا
  const error = (await checkPerson(firstName, lastName, email)) || checkPassword(password); // فحص البيانات
  if (error) return { statusCode: 400, data: error }; // نرجع الخطأ إن وجد
  if (!USER_ROLES.includes(role)) { // إذا الصلاحية غير معروفة
    return { statusCode: 400, data: "الصلاحية غير صحيحة" }; // نرجع خطأ
  } // نهاية الشرط
  const hash = await bcrypt.hash(password, 10); // تشفير كلمة المرور
  const user = await userModel.create({ firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim().toLowerCase(), password: hash, role }); // حفظ المستخدم
  return { statusCode: 201, data: publicUser(user) }; // نرجع بيانات الحساب الجديد
}; // نهاية إنشاء الحساب

export const login = async ({ email, password }: LoginParams, ip: string) => { // تسجيل الدخول
  if (!email || !password) { // إذا فيه حقل ناقص
    return { statusCode: 400, data: "الإيميل وكلمة المرور مطلوبان" }; // نرجع خطأ
  } // نهاية الشرط
  const cleanEmail = String(email).trim().toLowerCase(); // توحيد شكل الإيميل
  const key = `${ip} ${cleanEmail}`; // نحسب المحاولات لكل جهاز مع كل إيميل، حتى لا يوقف شخص غريب حساب غيره
  const minutes = tryAttempt(key); // تسجيل المحاولة
  if (minutes) return waitMessage(minutes); // موقوف مؤقتًا
  const user = await userModel.findOne({ email: cleanEmail }); // البحث عن المستخدم
  const match = user && (await bcrypt.compare(String(password), user.password)); // مقارنة كلمة المرور
  if (!user || !match) { // إذا الإيميل أو كلمة المرور غلط
    return { statusCode: 400, data: "الإيميل أو كلمة المرور غير صحيحة" }; // رسالة موحدة للأمان
  } // نهاية الشرط
  clearAttempts(key); // الكلمة صحيحة، نمسح المحاولات
  if (!user.active) return { statusCode: 403, data: "هذا الحساب موقوف، راجع المدير" }; // أوقفه المدير
  return { statusCode: 200, data: { token: createToken(user), user: publicUser(user) } }; // نرجع التوكن وبيانات المستخدم
}; // نهاية الدخول

const findUser = async (id: string) => // البحث عن مستخدم
  mongoose.isValidObjectId(id) ? await userModel.findById(id) : null; // أو null إذا غير موجود

export const setActive = async (id: string, active: unknown, admin: IUser) => { // إيقاف حساب أو تشغيله
  if (typeof active !== "boolean") return { statusCode: 400, data: "الطلب غير صحيح" }; // قيمة غير معروفة
  if (id === String(admin._id)) return { statusCode: 400, data: "لا يمكنك إيقاف حسابك" }; // حتى يبقى مدير واحد على الأقل
  const user = await findUser(id); // البحث عن المستخدم
  if (!user) return { statusCode: 404, data: "المستخدم غير موجود" }; // غير موجود
  user.active = active; // الحالة الجديدة
  await user.save(); // حفظ التغيير
  notifyUser(user._id); // يخرج من أجهزته فورًا عند الإيقاف
  return { statusCode: 200, data: publicUser(user) }; // نرجع بيانات الحساب
}; // نهاية الدالة

export const updateUser = async (id: string, { firstName, lastName, email }: Omit<CreateUserParams, "password" | "role">) => { // تعديل اسم مستخدم أو إيميله
  const user = await findUser(id); // البحث عن المستخدم
  if (!user) return { statusCode: 404, data: "المستخدم غير موجود" }; // غير موجود
  const error = await checkPerson(firstName, lastName, email, String(user._id)); // فحص البيانات
  if (error) return { statusCode: 400, data: error }; // نرجع الخطأ إن وجد
  user.firstName = firstName.trim(); // الاسم الأول
  user.lastName = lastName.trim(); // اسم العائلة
  user.email = email.trim().toLowerCase(); // الإيميل
  await user.save(); // حفظ التغيير
  notifyUser(user._id); // يظهر الاسم الجديد في أجهزته
  return { statusCode: 200, data: publicUser(user) }; // نرجع بيانات الحساب
}; // نهاية الدالة

export const resetPassword = async (id: string, password: string, admin: IUser) => { // المدير يضع كلمة مرور جديدة لموظف
  if (id === String(admin._id)) return { statusCode: 400, data: "غيّر كلمة مرورك من زر المفتاح بجانب اسمك" }; // حسابه يحتاج الكلمة الحالية
  const user = await findUser(id); // البحث عن المستخدم
  if (!user) return { statusCode: 404, data: "المستخدم غير موجود" }; // غير موجود
  const error = checkPassword(password); // فحص الكلمة الجديدة
  if (error) return { statusCode: 400, data: error }; // نرجع الخطأ إن وجد
  await savePassword(user, password); // حفظها
  clearEmail(user.email); // مسح محاولاته الخاطئة
  return { statusCode: 200, data: publicUser(user) }; // نرجع بيانات الحساب
}; // نهاية الدالة

export const changePassword = async ({ current, password }: { current: string; password: string }, me: IUser) => { // المستخدم يغير كلمة مروره
  const user = await userModel.findById(me._id); // حسابه مع كلمة المرور المشفرة
  if (!user) return { statusCode: 404, data: "المستخدم غير موجود" }; // غير موجود
  const key = `change ${String(user._id)}`; // حساب المحاولات لهذا الحساب
  const minutes = tryAttempt(key); // تسجيل المحاولة
  if (minutes) return waitMessage(minutes); // موقوف مؤقتًا
  if (typeof current !== "string" || !(await bcrypt.compare(current, user.password))) { // إذا الكلمة الحالية غلط
    return { statusCode: 400, data: "الكلمة الحالية غير صحيحة" }; // نرجع خطأ
  } // نهاية الشرط
  clearAttempts(key); // صحيحة، نمسح المحاولات
  const error = checkPassword(password); // فحص الكلمة الجديدة
  if (error) return { statusCode: 400, data: error }; // نرجع الخطأ إن وجد
  await savePassword(user, password); // حفظها
  return { statusCode: 200, data: { token: createToken(user), user: publicUser(user) } }; // توكن جديد حتى يبقى داخلًا في هذا الجهاز
}; // نهاية الدالة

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
    { $set: { password: hash, role: "admin", active: true }, $setOnInsert: { firstName: "مدير", lastName: "المتجر" } }, // يصبح مديرًا
    { upsert: true }, // إذا غير موجود ننشئه
  ); // نهاية التحديث
  console.log("تم تجهيز حساب المدير"); // رسالة نجاح
}; // نهاية الدالة
