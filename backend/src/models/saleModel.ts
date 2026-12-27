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
  total: number; // إجمالي السطر بعد نصيبه من الخصم
} // نهاية الواجهة

export interface IRefund { // عملية إرجاع على الفاتورة
  requestId: string; // رقم الطلب، يمنع تسجيل نفس الإرجاع مرتين
  items: { line: number; quantity: number; total: number }[]; // رقم السطر في الفاتورة، والكمية المرتجعة، ومبلغها
  total: number; // المبلغ الذي رجع للعميل، شامل الضريبة
  vat: number; // الضريبة منه
  reason: string; // السبب
  userName: string; // من نفذ الإرجاع
  createdAt: Date; // وقته
} // نهاية الواجهة

export interface ISale extends Document { // شكل الفاتورة
  number: number; // رقم الفاتورة المتسلسل
  requestId: string; // رقم الطلب، يمنع تسجيل نفس البيع مرتين
  cashier: Types.ObjectId; // رقم البائع
  cashierName: string; // اسمه وقت البيع
  items: ISaleItem[]; // المنتجات المباعة
  discount: number; // مبلغ الخصم على الفاتورة
  net: number; // المبلغ قبل الضريبة
  vat: number; // مبلغ الضريبة
  vatRate: number; // نسبة الضريبة وقت البيع
  total: number; // الإجمالي شامل الضريبة
  payment: Payment; // طريقة الدفع
  received: number; // المبلغ المستلم
  change: number; // الباقي للعميل
  refunds: IRefund[]; // عمليات الإرجاع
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

const refundSchema = new Schema<IRefund>({ // مخطط الإرجاع
  requestId: { type: String, required: true }, // مطلوب
  items: { type: [new Schema({ line: Number, quantity: Number, total: Number }, { _id: false })], required: true }, // المنتجات المرتجعة
  total: { type: Number, required: true }, // مطلوب
  vat: { type: Number, required: true }, // مطلوب
  reason: { type: String, required: true }, // مطلوب
  userName: { type: String, required: true }, // مطلوب
  createdAt: { type: Date, required: true }, // مطلوب
}, { _id: false }); // الإرجاع محفوظ داخل فاتورته

const saleSchema = new Schema<ISale>({ // مخطط الفاتورة
  number: { type: Number, required: true, unique: true }, // لا يتكرر
  requestId: { type: String, required: true, unique: true }, // لا يتكرر
  cashier: { type: Schema.Types.ObjectId, ref: "user", required: true }, // مربوط بالمستخدم
  cashierName: { type: String, required: true }, // مطلوب
  items: { type: [saleItemSchema], required: true }, // المنتجات
  discount: { type: Number, default: 0 }, // صفر إذا لا يوجد خصم
  net: { type: Number, required: true }, // مطلوب
  vat: { type: Number, required: true }, // مطلوب
  vatRate: { type: Number, required: true }, // مطلوب
  total: { type: Number, required: true }, // مطلوب
  payment: { type: String, enum: PAYMENTS, required: true }, // نقدي أو شبكة
  received: { type: Number, required: true }, // مطلوب
  change: { type: Number, required: true }, // مطلوب
  refunds: { type: [refundSchema], default: [] }, // فارغة عند البيع
}, { timestamps: { createdAt: true, updatedAt: false } }); // يحفظ وقت البيع تلقائيًا

export const saleModel = mongoose.model<ISale>("sale", saleSchema); // تصدير النموذج
