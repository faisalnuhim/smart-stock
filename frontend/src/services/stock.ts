import type { Product } from "../types"; // نوع المنتج

export const stockLabel = (product: Product) => { // علامة المخزون
  if (product.quantity === 0) return "نفد"; // لا توجد كمية
  if (product.quantity <= product.minQuantity) return "قارب على النفاد"; // وصل إلى حد التنبيه
  return ""; // الكمية كافية
}; // نهاية الدالة

export const isWhole = (item: { unit: Product["unit"] }) => item.unit === "piece" || item.unit === "box"; // القطعة والعلبة بدون كسور
export const newRequestId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`; // رقم للطلب يمنع تسجيل العملية مرتين
