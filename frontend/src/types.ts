export interface Category { // بيانات التصنيف
  id: string; // الرقم المعرف
  name: string; // الاسم
} // نهاية الواجهة

export const UNIT_NAMES = { piece: "قطعة", box: "علبة", kg: "كيلو", meter: "متر" }; // أسماء وحدات البيع بالعربي
export type Unit = keyof typeof UNIT_NAMES; // نوع الوحدة

export interface Product { // بيانات المنتج
  id: string; // الرقم المعرف
  name: string; // الاسم
  specs: string; // المواصفات
  categoryId: string; // رقم التصنيف
  categoryName: string; // اسم التصنيف
  barcode: string; // الباركود
  unit: Unit; // وحدة البيع
  cost?: number; // سعر الشراء، يصل للمدير فقط
  price: number; // سعر البيع
  quantity: number; // الكمية
  minQuantity: number; // حد التنبيه
  imageUrl: string; // رابط الصورة، أو فارغ
} // نهاية الواجهة

export const PAYMENT_NAMES = { cash: "نقدي", card: "شبكة" }; // أسماء طرق الدفع بالعربي
export type Payment = keyof typeof PAYMENT_NAMES; // نوع طريقة الدفع

export interface SaleItem { // سطر في الفاتورة
  name: string; // اسم المنتج
  specs: string; // المواصفات
  unit: Unit; // وحدة البيع
  price: number; // السعر شامل الضريبة
  quantity: number; // الكمية
  total: number; // إجمالي السطر
} // نهاية الواجهة

export interface Sale { // بيانات الفاتورة
  id: string; // الرقم المعرف
  number: number; // رقم الفاتورة
  cashierName: string; // البائع
  items: SaleItem[]; // المنتجات
  net: number; // قبل الضريبة
  vat: number; // الضريبة
  vatRate: number; // نسبة الضريبة
  total: number; // الإجمالي شامل الضريبة
  payment: Payment; // طريقة الدفع
  received: number; // المبلغ المستلم
  change: number; // الباقي
  createdAt: string; // وقت البيع
} // نهاية الواجهة
