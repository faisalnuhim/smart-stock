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
  gross: number; // إجمالي السطر قبل الخصم
  total: number; // إجمالي السطر بعد الخصم
  returned: number; // الكمية التي رجعت منه
} // نهاية الواجهة

export interface Refund { // عملية إرجاع
  total: number; // المبلغ الذي رجع للعميل
  vat: number; // الضريبة منه
  reason: string; // السبب
  userName: string; // من نفذه
  createdAt: string; // وقته
} // نهاية الواجهة

export interface Sale { // بيانات الفاتورة
  id: string; // الرقم المعرف
  number: number; // رقم الفاتورة
  cashierName: string; // البائع
  items: SaleItem[]; // المنتجات
  discount: number; // الخصم
  net: number; // قبل الضريبة
  vat: number; // الضريبة
  vatRate: number; // نسبة الضريبة
  total: number; // الإجمالي شامل الضريبة
  payment: Payment; // طريقة الدفع
  received: number; // المبلغ المستلم
  change: number; // الباقي
  refunds: Refund[]; // عمليات الإرجاع
  createdAt: string; // وقت البيع
} // نهاية الواجهة

export const MOVEMENT_NAMES = { start: "رصيد أول", add: "إضافة بضاعة", correct: "تصحيح", sale: "بيع", refund: "إرجاع" }; // أسماء حركات المخزون

export interface Movement { // حركة في المخزون
  id: string; // الرقم المعرف
  name: string; // اسم المنتج
  specs: string; // المواصفات
  unit: Unit; // وحدة البيع
  type: keyof typeof MOVEMENT_NAMES; // نوع الحركة
  change: number; // مقدار التغيير
  after: number; // الكمية بعدها
  reason: string; // السبب
  saleNumber?: number; // رقم الفاتورة إن وجد
  userName: string; // من نفذها
  createdAt: string; // وقتها
} // نهاية الواجهة

export interface Report { // تقرير فترة
  count: number; // عدد الفواتير
  average: number; // متوسط الفاتورة
  sales: number; // المبيعات بعد الخصم وقبل المرتجعات
  discounts: number; // الخصومات
  refunds: number; // المرتجعات
  net: number; // صافي المبيعات
  vat: number; // الضريبة
  cost: number; // تكلفة البضاعة
  profit: number; // الربح
  cash: number; // صافي النقدي
  card: number; // صافي الشبكة
  monthly: boolean; // هل التفاصيل بالأشهر
  periods: { date: string; sales: number; profit: number }[]; // كل يوم أو شهر
  products: { name: string; specs: string; unit: Unit; quantity: number; sales: number; profit: number }[]; // الأكثر مبيعًا
} // نهاية الواجهة

export interface DraftProduct { // منتج جهزه المساعد ولم يحفظ بعد
  name: string; // الاسم
  specs: string; // المواصفات
  category: string; // اسم التصنيف
  categoryId: string; // رقم التصنيف، أو فارغ إذا كان جديدًا
  barcode: string; // الباركود
  unit: Unit; // وحدة البيع
  price: number | null; // سعر البيع، أو null إذا لم يذكر
  cost: number | null; // سعر الشراء، أو null إذا لم يذكر
  quantity: number | null; // الكمية، أو null إذا لم تذكر
  minQuantity: number; // حد التنبيه
  imageUrl: string; // رابط الصورة إن ذكر
} // نهاية الواجهة

export interface DraftChange { // تعديل أو حذف جهزه المساعد
  kind: "edit_product" | "add_stock" | "correct_stock" | "delete_product" | "rename_category" | "delete_category"; // نوعه
  id: string; // رقم المنتج أو التصنيف
  name: string; // اسمه الحالي
  lines: { label: string; before: string; after: string }[]; // ما سيتغير
  values: Record<string, string | number>; // القيم الجديدة
  expected: Record<string, string | number>; // القيم وقت تجهيز البطاقة
  askImage: boolean; // هل نطلب صورة جديدة
  imageUrl: string; // رابط الصورة إن ذكر
} // نهاية الواجهة

export interface Draft { // بطاقة تأكيد من المساعد
  categories: string[]; // تصنيفات جديدة
  products: DraftProduct[]; // منتجات جديدة
  changes: DraftChange[]; // تعديلات وحذف
} // نهاية الواجهة
