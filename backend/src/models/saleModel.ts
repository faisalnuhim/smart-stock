import mongoose, { Schema, Document, Types } from "mongoose"; // للتعامل مع MongoDB
import type { Unit } from "./productModel.js"; // نوع وحدة البيع

export const PAYMENTS = ["cash", "card"] as const; // طرق الدفع: نقدي وشبكة
export type Payment = (typeof PAYMENTS)[number]; // نوع طريقة الدفع

export interface ISaleItem { // سطر في الفاتورة، نحفظ نسخة من بيانات المنتج حتى لا تتغير الفاتورة إذا تعدل أو حذف
  product: Types.ObjectId; // رقم المنتج
  name: string; // اسمه وقت البيع
  specs: string; // مواصفاته وقت البيع
  unit: Unit; // وحدة البيع
  price: number; // سعر البيع وقتها، شامل الضريبة
  cost: number; // سعر الشراء وقتها، لحساب الربح في التقارير
  quantity: number; // الكمية المباعة
  total: number; // إجمالي السطر
} // نهاية الواجهة

export interface ISale extends Document { // شكل الفاتورة
  number: number; // رقم الفاتورة المتسلسل
  requestId: string; // رقم الطلب، يمنع تسجيل نفس البيع مرتين
  cashier: Types.ObjectId; // رقم البائع
  cashierName: string; // اسمه وقت البيع
  items: ISaleItem[]; // المنتجات المباعة
  net: number; // المبلغ قبل الضريبة
  vat: number; // مبلغ الضريبة
  vatRate: number; // نسبة الضريبة وقت البيع
  total: number; // الإجمالي شامل الضريبة
  payment: Payment; // طريقة الدفع
  received: number; // المبلغ المستلم
  change: number; // الباقي للعميل
  createdAt: Date; // وقت البيع
} // نهاية الواجهة

const saleItemSchema = new Schema<ISaleItem>({ // مخطط السطر
  product: { type: Schema.Types.ObjectId, ref: "product", required: true }, // مربوط بالمنتج
  name: { type: String, required: true }, // مطلوب
  specs: { type: String, default: "" }, // فارغ إذا لم يكتب
  unit: { type: String, required: true }, // مطلوب
  price: { type: Number, required: true }, // مطلوب
  cost: { type: Number, required: true }, // مطلوب
  quantity: { type: Number, required: true }, // مطلوب
  total: { type: Number, required: true }, // مطلوب
}, { _id: false }); // السطر لا يحتاج رقمًا خاصًا به

const saleSchema = new Schema<ISale>({ // مخطط الفاتورة
  number: { type: Number, required: true, unique: true }, // لا يتكرر
  requestId: { type: String, required: true, unique: true }, // لا يتكرر
  cashier: { type: Schema.Types.ObjectId, ref: "user", required: true }, // مربوط بالمستخدم
  cashierName: { type: String, required: true }, // مطلوب
  items: { type: [saleItemSchema], required: true }, // المنتجات
  net: { type: Number, required: true }, // مطلوب
  vat: { type: Number, required: true }, // مطلوب
  vatRate: { type: Number, required: true }, // مطلوب
  total: { type: Number, required: true }, // مطلوب
  payment: { type: String, enum: PAYMENTS, required: true }, // نقدي أو شبكة
  received: { type: Number, required: true }, // مطلوب
  change: { type: Number, required: true }, // مطلوب
}, { timestamps: { createdAt: true, updatedAt: false } }); // يحفظ وقت البيع تلقائيًا

export const saleModel = mongoose.model<ISale>("sale", saleSchema); // تصدير النموذج
