import mongoose, { Schema, Document, Types } from "mongoose"; // للتعامل مع MongoDB

export const UNITS = ["piece", "box", "kg", "meter"] as const; // وحدات البيع: قطعة، علبة، كيلو، متر
export type Unit = (typeof UNITS)[number]; // نوع الوحدة

export interface IProduct extends Document { // شكل المنتج
  name: string; // اسم المنتج
  specs: string; // المواصفات: مقاس أو لون أو موديل، اختياري
  category: Types.ObjectId; // التصنيف التابع له
  barcode?: string | undefined; // الباركود، اختياري
  unit: Unit; // وحدة البيع
  cost: number; // سعر الشراء
  price: number; // سعر البيع
  quantity: number; // الكمية المتوفرة
  minQuantity: number; // حد التنبيه
  image: string; // الصورة محفوظة كنص
  imageVersion: number; // صفر يعني لا توجد صورة، ويتغير الرقم مع كل صورة جديدة
} // نهاية الواجهة

const productSchema = new Schema<IProduct>({ // مخطط المنتج في القاعدة
  name: { type: String, required: true, trim: true }, // مطلوب
  specs: { type: String, default: "", trim: true }, // فارغ إذا لم يكتب
  category: { type: Schema.Types.ObjectId, ref: "category", required: true }, // مربوط بجدول التصنيفات
  barcode: { type: String, unique: true, sparse: true, trim: true }, // لا يتكرر، ويسمح بتركه فارغًا
  unit: { type: String, enum: UNITS, default: "piece" }, // قطعة هي الاختيار التلقائي
  cost: { type: Number, required: true, min: 0 }, // لا يقل عن صفر
  price: { type: Number, required: true, min: 0 }, // لا يقل عن صفر
  quantity: { type: Number, required: true, min: 0 }, // لا تقل عن صفر
  minQuantity: { type: Number, default: 0, min: 0 }, // لا يقل عن صفر
  image: { type: String, default: "", select: false }, // لا تأتي مع القائمة حتى تبقى سريعة
  imageVersion: { type: Number, default: 0 }, // رقم نسخة الصورة
}); // نهاية المخطط

export const productModel = mongoose.model<IProduct>("product", productSchema); // تصدير النموذج
