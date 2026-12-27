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
