import mongoose from "mongoose"; // لفحص الرقم المعرف
import { categoryModel, type ICategory } from "../models/categoryModel.js"; // نموذج التصنيف
import { productModel, UNITS, type IProduct, type Unit } from "../models/productModel.js"; // نموذج المنتج
import type { IUser } from "../models/userModel.js"; // نوع المستخدم
import { notify } from "./live.js"; // التحديث المباشر
import { recordMovement } from "./stockService.js"; // سجل المخزون

const MAX_IMAGE = 500_000; // أقصى حجم للصورة بعد تحويلها إلى نص
const IMAGE_PATTERN = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/; // الصيغ المسموحة للصور

export interface ProductParams { // البيانات القادمة من النموذج
  name: string; // الاسم
  specs?: string; // المواصفات
  categoryId: string; // رقم التصنيف
  barcode?: string; // الباركود
  unit: Unit; // وحدة البيع
  cost: number; // سعر الشراء
  price: number; // سعر البيع
  quantity: number; // الكمية
  minQuantity: number; // حد التنبيه
  image?: string; // صورة جديدة، أو نص فارغ لحذفها، أو لا ترسل لإبقائها
} // نهاية الواجهة

const publicProduct = (product: IProduct, isAdmin: boolean) => { // البيانات التي نرسلها للواجهة
  const category = product.category as unknown as ICategory | null; // التصنيف بعد جلب بياناته
  return { // بيانات المنتج
    id: String(product._id), // الرقم المعرف
    name: product.name, // الاسم
    specs: product.specs, // المواصفات
    categoryId: category ? String(category._id) : "", // رقم التصنيف
    categoryName: category?.name ?? "", // اسم التصنيف
    barcode: product.barcode ?? "", // الباركود
    unit: product.unit, // وحدة البيع
    price: product.price, // سعر البيع
    quantity: product.quantity, // الكمية
    minQuantity: product.minQuantity, // حد التنبيه
    imageUrl: product.imageVersion ? `/product/${product._id}/image?v=${product.imageVersion}` : "", // رابط الصورة
    ...(isAdmin ? { cost: product.cost } : {}), // سعر الشراء للمدير فقط
  }; // نهاية البيانات
}; // نهاية الدالة

const isText = (value: unknown, max: number): value is string => // هل القيمة نص بطول مقبول
  typeof value === "string" && value.trim().length <= max; // نرجع النتيجة

const isAmount = (value: unknown): value is number => // هل القيمة رقم مقبول
  typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 10_000_000; // نرجع النتيجة

const round = (value: number, digits: number) => Number(value.toFixed(digits)); // تقريب الرقم

const checkProduct = async (p: ProductParams, currentId?: string) => { // فحص البيانات قبل الحفظ، يرجع رسالة الخطأ أو نصًا فارغًا
  if (!isText(p.name, 100) || !p.name.trim()) return "اسم المنتج مطلوب، وبحد أقصى 100 حرف"; // الاسم
  if (!isText(p.specs ?? "", 100)) return "المواصفات بحد أقصى 100 حرف"; // المواصفات
  if (!isText(p.barcode ?? "", 50)) return "الباركود بحد أقصى 50 خانة"; // الباركود
  if (!UNITS.includes(p.unit)) return "وحدة البيع غير صحيحة"; // الوحدة
  if (!isAmount(p.cost)) return "سعر الشراء غير صحيح"; // سعر الشراء
  if (!isAmount(p.price)) return "سعر البيع غير صحيح"; // سعر البيع
  if (!isAmount(p.quantity)) return "الكمية غير صحيحة"; // الكمية
  if (!isAmount(p.minQuantity)) return "حد التنبيه غير صحيح"; // حد التنبيه
  const whole = p.unit === "piece" || p.unit === "box"; // القطعة والعلبة لا تقبلان الكسور
  if (whole && !(Number.isInteger(p.quantity) && Number.isInteger(p.minQuantity))) { // إذا فيه كسر
    return "الكمية وحد التنبيه يجب أن يكونا بدون كسور مع القطعة والعلبة"; // نرجع الخطأ
  } // نهاية الشرط
  if (p.image && (typeof p.image !== "string" || p.image.length > MAX_IMAGE || !IMAGE_PATTERN.test(p.image))) { // فحص الصورة
    return "الصورة غير صالحة أو حجمها كبير"; // نرجع الخطأ
  } // نهاية الشرط
  if (!mongoose.isValidObjectId(p.categoryId) || !(await categoryModel.exists({ _id: String(p.categoryId) }))) { // فحص التصنيف
    return "اختر تصنيفًا موجودًا"; // نرجع الخطأ
  } // نهاية الشرط
  const others = currentId ? { _id: { $ne: currentId } } : {}; // عند التعديل نستثني المنتج نفسه
  if (p.barcode?.trim() && (await productModel.exists({ barcode: p.barcode.trim(), ...others }))) { // باركود مكرر
    return "هذا الباركود مستخدم لمنتج آخر"; // نرجع الخطأ
  } // نهاية الشرط
  if (await productModel.exists({ name: p.name.trim(), specs: (p.specs ?? "").trim(), ...others })) { // منتج مكرر
    return "يوجد منتج بنفس الاسم والمواصفات"; // نرجع الخطأ
  } // نهاية الشرط
  return ""; // البيانات سليمة
}; // نهاية الدالة

const toFields = (p: ProductParams) => ({ // تجهيز البيانات للحفظ
  name: p.name.trim(), // بدون فراغات زائدة
  specs: (p.specs ?? "").trim(), // بدون فراغات زائدة
  category: new mongoose.Types.ObjectId(p.categoryId), // رقم التصنيف
  barcode: p.barcode?.trim() || undefined, // لا يحفظ إذا كان فارغًا
  unit: p.unit, // وحدة البيع
  cost: round(p.cost, 2), // خانتان بعد الفاصلة
  price: round(p.price, 2), // خانتان بعد الفاصلة
  quantity: round(p.quantity, 3), // ثلاث خانات للكيلو والمتر
  minQuantity: round(p.minQuantity, 3), // ثلاث خانات للكيلو والمتر
  ...(p.image === undefined ? {} : { image: p.image, imageVersion: p.image ? Date.now() : 0 }), // الصورة إذا تغيرت
}); // نهاية الدالة

export const getProducts = async (isAdmin: boolean) => { // جلب كل المنتجات
  const products = await productModel.find().sort({ name: 1, specs: 1 }).populate("category"); // مرتبة بالاسم مع التصنيف
  return { statusCode: 200, data: products.map((product) => publicProduct(product, isAdmin)) }; // نرجع القائمة
}; // نهاية الدالة

export const createProduct = async (params: ProductParams, user: IUser) => { // إضافة منتج
  const error = await checkProduct(params); // فحص البيانات
  if (error) return { statusCode: 400, data: error }; // نرجع الخطأ إن وجد
  const product = await productModel.create(toFields(params)); // حفظ المنتج
  if (product.quantity > 0) { // إذا بدأ بكمية نسجلها في السجل
    await recordMovement({ id: product._id, name: product.name, specs: product.specs, unit: product.unit }, "start", product.quantity, product.quantity, user); // رصيد أول
  } // نهاية الشرط
  await product.populate("category"); // جلب بيانات التصنيف
  notify("products"); // تحديث كل الأجهزة
  return { statusCode: 201, data: publicProduct(product, true) }; // نرجع المنتج الجديد
}; // نهاية الدالة

export const updateProduct = async (id: string, params: ProductParams) => { // تعديل منتج
  const product = mongoose.isValidObjectId(id) ? await productModel.findById(id) : null; // البحث عن المنتج
  if (!product) return { statusCode: 404, data: "المنتج غير موجود" }; // غير موجود
  const fields = { ...params, quantity: product.quantity }; // الكمية لا تتغير من هنا، بل من صفحة المخزون حتى تسجل كل حركة
  const error = await checkProduct(fields, id); // فحص البيانات
  if (error) return { statusCode: 400, data: error }; // نرجع الخطأ إن وجد
  product.set(toFields(fields)); // وضع البيانات الجديدة
  await product.save(); // حفظ التعديل
  await product.populate("category"); // جلب بيانات التصنيف
  notify("products"); // تحديث كل الأجهزة
  return { statusCode: 200, data: publicProduct(product, true) }; // نرجع المنتج بعد التعديل
}; // نهاية الدالة

export const setProductImage = async (id: string, image: unknown) => { // حفظ صورة منتج موجود
  if (typeof image !== "string" || image.length > MAX_IMAGE || !IMAGE_PATTERN.test(image)) return { statusCode: 400, data: "الصورة غير صالحة أو حجمها كبير" }; // صورة غير مقبولة
  const result = mongoose.isValidObjectId(id) ? await productModel.updateOne({ _id: id }, { $set: { image, imageVersion: Date.now() } }) : null; // حفظها
  if (!result?.matchedCount) return { statusCode: 404, data: "المنتج غير موجود" }; // غير موجود
  notify("products"); // تحديث كل الأجهزة
  return { statusCode: 200, data: "تم حفظ الصورة" }; // نرجع رسالة نجاح
}; // نهاية الدالة

export const deleteProduct = async (id: string) => { // حذف منتج
  const result = mongoose.isValidObjectId(id) ? await productModel.deleteOne({ _id: id }) : null; // الحذف
  if (!result?.deletedCount) return { statusCode: 404, data: "المنتج غير موجود" }; // غير موجود
  notify("products"); // تحديث كل الأجهزة
  return { statusCode: 200, data: "تم حذف المنتج" }; // نرجع رسالة نجاح
}; // نهاية الدالة

export const getProductImage = async (id: string) => { // جلب صورة المنتج
  const product = mongoose.isValidObjectId(id) ? await productModel.findById(id).select("+image") : null; // المنتج مع صورته
  const [, type, content] = product?.image?.match(IMAGE_PATTERN) ?? []; // فصل نوع الصورة عن محتواها
  return type && content ? { type, content: Buffer.from(content, "base64") } : null; // تحويل النص إلى صورة
}; // نهاية الدالة
