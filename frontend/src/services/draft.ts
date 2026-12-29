import { apiRequest } from "./api"; // دالة الطلبات
import type { Category, DraftChange, Product } from "../types"; // الأنواع المشتركة

export const CHANGE_NAMES = { edit_product: "تعديل", add_stock: "إضافة بضاعة", correct_stock: "تصحيح كمية", delete_product: "حذف المنتج", rename_category: "تعديل التصنيف", delete_category: "حذف التصنيف" }; // أسماء التغييرات
export const isDelete = (change: DraftChange) => change.kind === "delete_product" || change.kind === "delete_category"; // هل هو حذف

const sameAsCard = <T extends Product | Category>(list: T[], change: DraftChange): T => { // جلب العنصر الحالي والتأكد أنه مثل ما ظهر في البطاقة
  const found = list.find((item) => item.id === change.id); // البحث عنه
  if (!found) throw new Error("لم يعد موجودًا"); // حذفه شخص آخر
  if (Object.entries(change.expected).some(([field, value]) => found[field as keyof T] !== value)) throw new Error("تغيرت بياناته بعد تجهيز البطاقة، ألغها واطلب التعديل من جديد"); // حتى لا نحفظ فوق تعديل أحدث
  return found; // البيانات الحالية
}; // نهاية الدالة

export const applyChange = async (change: DraftChange, image: string | undefined, token: string | null) => { // تنفيذ تغيير واحد بعد تأكيد المدير
  const { kind, id, values } = change; // نوعه وقيمه
  if (kind === "delete_product") return apiRequest(`/product/${id}`, token, "DELETE"); // حذف منتج
  if (kind === "delete_category") return apiRequest(`/category/${id}`, token, "DELETE"); // حذف تصنيف
  if (kind === "rename_category") { // تغيير اسم تصنيف
    sameAsCard(await apiRequest<Category[]>("/category", token), change); // التأكد أولًا
    return apiRequest(`/category/${id}`, token, "PUT", values); // حفظ الاسم
  } // نهاية التصنيف
  const product = sameAsCard(await apiRequest<Product[]>("/product", token), change); // بيانات المنتج الحالية
  if (kind === "add_stock") return apiRequest(`/stock/${id}/add`, token, "POST", values); // بضاعة وصلت
  if (kind === "correct_stock") return apiRequest(`/stock/${id}/correct`, token, "POST", values); // تصحيح كمية
  const { name, specs, categoryId, barcode, unit, cost, price, quantity, minQuantity } = product; // باقي بيانات المنتج كما هي
  return apiRequest(`/product/${id}`, token, "PUT", { name, specs, categoryId, barcode, unit, cost, price, quantity, minQuantity, ...values, image }); // حفظ التعديل
}; // نهاية الدالة
