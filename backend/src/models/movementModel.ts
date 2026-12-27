import mongoose, { Schema, Document, Types } from "mongoose"; // للتعامل مع MongoDB
import type { Unit } from "./productModel.js"; // نوع وحدة البيع

export const MOVEMENTS = ["start", "add", "correct", "sale", "refund"] as const; // رصيد أول، إضافة، تصحيح، بيع، إرجاع
export type MovementType = (typeof MOVEMENTS)[number]; // نوع الحركة

export interface IMovement extends Document { // شكل حركة المخزون
  product: Types.ObjectId; // رقم المنتج
  name: string; // اسمه وقت الحركة
  specs: string; // مواصفاته وقت الحركة
  unit: Unit; // وحدة البيع
  type: MovementType; // نوع الحركة
  change: number; // مقدار التغيير، موجب للزيادة وسالب للنقص
  after: number; // الكمية بعد الحركة
  reason: string; // السبب إن كتب
  saleNumber?: number | undefined; // رقم الفاتورة في البيع والإرجاع
  userName: string; // من نفذها
  createdAt: Date; // وقتها
} // نهاية الواجهة

const movementSchema = new Schema<IMovement>({ // مخطط الحركة في القاعدة
  product: { type: Schema.Types.ObjectId, ref: "product", required: true, index: true }, // مربوط بالمنتج، والفهرس يسرّع البحث
  name: { type: String, required: true }, // مطلوب
  specs: { type: String, default: "" }, // فارغ إذا لم يكتب
  unit: { type: String, required: true }, // مطلوب
  type: { type: String, enum: MOVEMENTS, required: true }, // أحد الأنواع المعروفة
  change: { type: Number, required: true }, // مطلوب
  after: { type: Number, required: true }, // مطلوب
  reason: { type: String, default: "" }, // اختياري
  saleNumber: { type: Number }, // للبيع والإرجاع فقط
  userName: { type: String, required: true }, // مطلوب
}, { timestamps: { createdAt: true, updatedAt: false } }); // يحفظ وقت الحركة تلقائيًا

export const movementModel = mongoose.model<IMovement>("movement", movementSchema); // تصدير النموذج
