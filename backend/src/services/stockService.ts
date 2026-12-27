import mongoose from "mongoose"; // لفحص الرقم المعرف
import { movementModel, type IMovement, type MovementType } from "../models/movementModel.js"; // نموذج الحركة
import { productModel, type IProduct, type Unit } from "../models/productModel.js"; // نموذج المنتج
import type { IUser } from "../models/userModel.js"; // نوع المستخدم
import { notify } from "./live.js"; // التحديث المباشر

const LIST_LIMIT = 200; // عدد الحركات المعروضة
const MAX_QUANTITY = 10_000_000; // أكبر كمية مقبولة

interface StockParams { // البيانات القادمة من صفحة المخزون
  quantity: number; // الكمية المضافة، أو الكمية الفعلية عند التصحيح
  reason?: string; // السبب
} // نهاية الواجهة

interface MovedProduct { // بيانات المنتج التي نحفظها مع الحركة
  id: unknown; // رقمه
  name: string; // اسمه
  specs: string; // مواصفاته
  unit: Unit; // وحدته
} // نهاية الواجهة

export const roundQuantity = (value: number) => Math.round(value * 1000) / 1000; // تقريب الكمية إلى ثلاث خانات

const replaceStock = async (id: unknown, next: (current: number) => number): Promise<{ before: number; after: number } | null> => { // تغيير الكمية بأمان، ويرجع null إذا لم ينجح
  for (let attempt = 0; attempt < 10; attempt++) { // نعيد المحاولة إذا غيّر شخص آخر الكمية في نفس اللحظة
    const product = await productModel.findById(id); // الكمية الحالية
    if (!product) return null; // المنتج محذوف
    const after = roundQuantity(next(product.quantity)); // الكمية الجديدة
    if (after < 0) return null; // لا تكفي
    const result = await productModel.updateOne({ _id: product._id, quantity: product.quantity }, { $set: { quantity: after } }); // نحفظ فقط إذا لم تتغير منذ قراءتها
    if (result.matchedCount) return { before: product.quantity, after }; // نجح التغيير
  } // نهاية المحاولات
  return null; // لم ينجح بعد كل المحاولات
}; // نهاية الدالة

export const changeStock = async (id: unknown, amount: number) => // زيادة الكمية أو نقصها، ويرجع الكمية بعدها أو null
  (await replaceStock(id, (current) => current + amount))?.after ?? null; // نرجع النتيجة

export const recordMovement = async (product: MovedProduct, type: MovementType, change: number, after: number, user: IUser, reason = "", saleNumber?: number) => { // تسجيل حركة في السجل
  await movementModel.create({ // حفظ الحركة
    product: product.id as IMovement["product"], // رقم المنتج
    name: product.name, // اسمه
    specs: product.specs, // مواصفاته
    unit: product.unit, // وحدته
    type, // نوع الحركة
    change, // مقدار التغيير
    after, // الكمية بعدها
    reason, // السبب
    saleNumber, // رقم الفاتورة إن وجد
    userName: `${user.firstName} ${user.lastName}`, // من نفذها
  }); // نهاية الحفظ
}; // نهاية الدالة

const checkStock = (product: IProduct, { quantity, reason = "" }: StockParams) => { // فحص الكمية والسبب، يرجع رسالة الخطأ أو نصًا فارغًا
  if (typeof quantity !== "number" || !Number.isFinite(quantity) || quantity < 0 || quantity > MAX_QUANTITY) return "الكمية غير صحيحة"; // رقم غير مقبول
  if ((product.unit === "piece" || product.unit === "box") && !Number.isInteger(quantity)) return "الكمية يجب أن تكون بدون كسور"; // كسر غير مسموح
  if (typeof reason !== "string" || reason.trim().length > 200) return "السبب بحد أقصى 200 حرف"; // سبب طويل
  return ""; // البيانات سليمة
}; // نهاية الدالة

const findProduct = async (id: string) => // البحث عن المنتج
  mongoose.isValidObjectId(id) ? await productModel.findById(id) : null; // أو null إذا غير موجود

const moved = (product: IProduct): MovedProduct => ({ id: product._id, name: product.name, specs: product.specs, unit: product.unit }); // بيانات المنتج للسجل

export const addStock = async (id: string, params: StockParams, user: IUser) => { // إضافة بضاعة وصلت
  const product = await findProduct(id); // البحث عن المنتج
  if (!product) return { statusCode: 404, data: "المنتج غير موجود" }; // غير موجود
  const error = checkStock(product, params); // فحص البيانات
  if (error) return { statusCode: 400, data: error }; // نرجع الخطأ إن وجد
  const amount = roundQuantity(params.quantity); // الكمية المضافة
  if (amount === 0) return { statusCode: 400, data: "الكمية غير صحيحة" }; // لا يوجد شيء نضيفه
  const after = await changeStock(product._id, amount); // زيادة الكمية
  if (after === null) return { statusCode: 400, data: "تعذر تغيير الكمية، حاول مرة ثانية" }; // لم ينجح
  await recordMovement(moved(product), "add", amount, after, user, params.reason?.trim()); // تسجيل الحركة
  notify("products"); // تحديث كل الأجهزة
  return { statusCode: 200, data: { quantity: after } }; // نرجع الكمية الجديدة
}; // نهاية الدالة

export const correctStock = async (id: string, params: StockParams, user: IUser) => { // تصحيح الكمية بعد الجرد
  const product = await findProduct(id); // البحث عن المنتج
  if (!product) return { statusCode: 404, data: "المنتج غير موجود" }; // غير موجود
  const error = checkStock(product, params); // فحص البيانات
  if (error) return { statusCode: 400, data: error }; // نرجع الخطأ إن وجد
  const reason = params.reason?.trim(); // السبب
  if (!reason) return { statusCode: 400, data: "اكتب سبب التصحيح" }; // السبب مطلوب هنا
  const result = await replaceStock(product._id, () => params.quantity); // وضع الكمية الفعلية
  if (!result) return { statusCode: 400, data: "تعذر تغيير الكمية، حاول مرة ثانية" }; // لم ينجح
  const change = roundQuantity(result.after - result.before); // الفرق
  if (change !== 0) await recordMovement(moved(product), "correct", change, result.after, user, reason); // تسجيل الحركة إذا فيه فرق
  notify("products"); // تحديث كل الأجهزة
  return { statusCode: 200, data: { quantity: result.after } }; // نرجع الكمية الجديدة
}; // نهاية الدالة

export const getMovements = async (productId: unknown) => { // سجل الحركات، لكل المنتجات أو لمنتج واحد
  if (productId !== undefined && !mongoose.isValidObjectId(productId)) return { statusCode: 400, data: "المنتج غير صحيح" }; // رقم غير صحيح
  const filter = productId ? { product: String(productId) } : {}; // منتج محدد أو الكل
  const movements = await movementModel.find(filter).sort({ createdAt: -1, _id: -1 }).limit(LIST_LIMIT); // الأحدث أولًا
  return { // نرجع القائمة
    statusCode: 200, // نجاح
    data: movements.map(({ _id, name, specs, unit, type, change, after, reason, saleNumber, userName, createdAt }) => // بيانات كل حركة
      ({ id: String(_id), name, specs, unit, type, change, after, reason, saleNumber, userName, createdAt })), // التي نرسلها للواجهة
  }; // نهاية الرد
}; // نهاية الدالة
