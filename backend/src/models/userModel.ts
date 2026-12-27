import mongoose, { Schema, Document } from "mongoose"; // للتعامل مع MongoDB

export const USER_ROLES = ["admin", "cashier"] as const; // الصلاحيات المسموحة: مدير وكاشير
export type UserRole = (typeof USER_ROLES)[number]; // نوع الصلاحية

export interface IUser extends Document { // شكل المستخدم
  firstName: string; // الاسم الأول
  lastName: string; // اسم العائلة
  email: string; // الإيميل
  password: string; // كلمة المرور المشفرة
  role: UserRole; // الصلاحية
  active: boolean; // هل الحساب شغال
  passwordVersion: number; // يزيد مع كل تغيير لكلمة المرور، فتتوقف الجلسات القديمة
} // نهاية الواجهة

const userSchema = new Schema<IUser>({ // مخطط المستخدم في القاعدة
  firstName: { type: String, required: true }, // مطلوب
  lastName: { type: String, required: true }, // مطلوب
  email: { type: String, required: true, unique: true, lowercase: true, trim: true }, // مطلوب ولا يتكرر
  password: { type: String, required: true }, // مطلوب
  role: { type: String, enum: USER_ROLES, default: "cashier" }, // أي حساب بدون صلاحية يعتبر كاشير
  active: { type: Boolean, default: true }, // الحسابات القديمة تعتبر شغالة
  passwordVersion: { type: Number, default: 0 }, // يبدأ من صفر
}); // نهاية المخطط

export const userModel = mongoose.model<IUser>("user", userSchema); // تصدير النموذج
