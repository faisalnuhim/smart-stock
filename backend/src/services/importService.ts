import { categoryModel } from "../models/categoryModel.js"; // نموذج التصنيف
import { productModel } from "../models/productModel.js"; // نموذج المنتج
import type { IUser } from "../models/userModel.js"; // نوع المستخدم
import { createCategory } from "./categoryService.js"; // إضافة تصنيف
import { createProduct, type ProductParams } from "./productService.js"; // إضافة منتج
import { simple } from "./text.js"; // توحيد الكتابة

const MAX_ROWS = 50; // عدد المنتجات في الدفعة الواحدة، والواجهة ترسل الملف على دفعات

interface ImportRow extends Omit<ProductParams, "categoryId" | "image"> { // سطر من ملف إكسل
  category: string; // اسم التصنيف
} // نهاية الواجهة

interface ImportResult { // نتيجة السطر
  status: "added" | "exists" | "error"; // أضيف، أو موجود من قبل، أو فيه خطأ
  id: string; // رقم المنتج إذا أضيف
  message: string; // سبب الخطأ
} // نهاية الواجهة

const importRow = async (row: ImportRow, categories: Map<string, string>, user: IUser): Promise<ImportResult> => { // إضافة سطر واحد
  const { name, specs = "", category } = row ?? {}; // بيانات السطر
  if (typeof name !== "string" || typeof specs !== "string" || typeof category !== "string" || !category.trim()) return { status: "error", id: "", message: "الاسم أو التصنيف ناقص" }; // سطر ناقص
  if (await productModel.exists({ name: name.trim(), specs: specs.trim() })) return { status: "exists", id: "", message: "" }; // موجود، فلا نكرره ولا نغيره
  const key = simple(category); // اسم التصنيف الموحد
  let categoryId = categories.get(key); // رقمه إذا كان موجودًا
  if (!categoryId) { // تصنيف جديد
    const { statusCode, data } = await createCategory(category); // إضافته
    if (statusCode !== 201 || typeof data === "string") return { status: "error", id: "", message: String(data) }; // اسم غير مقبول
    categoryId = data.id; // رقمه
    categories.set(key, categoryId); // حتى تستخدمه بقية الأسطر
  } // نهاية الشرط
  const { barcode, unit, cost, price, quantity, minQuantity } = row; // باقي البيانات
  const { statusCode, data } = await createProduct({ name, specs, categoryId, unit, cost, price, quantity, minQuantity, ...(barcode ? { barcode } : {}) }, user); // نفس فحص نموذج الإضافة
  if (statusCode !== 201 || typeof data === "string") return { status: "error", id: "", message: String(data) }; // بيانات غير مقبولة
  return { status: "added", id: data.id, message: "" }; // أضيف
}; // نهاية الدالة

export const importProducts = async (rows: unknown, user: IUser) => { // إضافة دفعة منتجات من إكسل
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > MAX_ROWS) return { statusCode: 400, data: `الدفعة من 1 إلى ${MAX_ROWS} منتج` }; // عدد غير مقبول
  const categories = new Map((await categoryModel.find()).map((c) => [simple(c.name), String(c._id)])); // التصنيفات الموجودة
  const results: ImportResult[] = []; // نتيجة كل سطر بالترتيب
  for (const row of rows) { // واحدًا بعد الآخر حتى لا يتكرر تصنيف أو منتج
    try { // نحاول الإضافة
      results.push(await importRow(row as ImportRow, categories, user)); // نتيجة السطر
    } catch (err) { // خطأ في سطر لا يوقف الباقي
      console.log(err); // نطبع السبب في التيرمنال
      results.push({ status: "error", id: "", message: "حدث خطأ في السيرفر" }); // نسجله
    } // نهاية المحاولة
  } // نهاية المرور
  return { statusCode: 200, data: results }; // نرجع النتائج
}; // نهاية الدالة
