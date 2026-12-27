import mongoose from "mongoose"; // لفحص الرقم المعرف
import { nextNumber } from "../models/counterModel.js"; // عداد أرقام الفواتير
import { productModel, type IProduct } from "../models/productModel.js"; // نموذج المنتج
import { PAYMENTS, saleModel, type ISale, type ISaleItem, type Payment } from "../models/saleModel.js"; // نموذج الفاتورة
import type { IUser } from "../models/userModel.js"; // نوع المستخدم

const VAT_RATE = 15; // نسبة الضريبة، والأسعار شاملة لها
const MAX_ITEMS = 200; // أكثر عدد منتجات في الفاتورة
const LIST_LIMIT = 200; // عدد الفواتير المعروضة في السجل

interface SaleParams { // البيانات القادمة من شاشة البيع
  requestId: string; // رقم الطلب
  items: { productId: string; quantity: number }[]; // المنتجات والكميات، والسعر نأخذه من القاعدة
  payment: Payment; // طريقة الدفع
  received?: number; // المبلغ المستلم نقدًا
  expectedTotal: number; // الإجمالي الذي ظهر للكاشير
} // نهاية الواجهة

const roundMoney = (value: number) => Math.round(value * 100 + 1e-6) / 100; // تقريب المبلغ إلى هللتين
const roundQuantity = (value: number) => Math.round(value * 1000) / 1000; // تقريب الكمية إلى ثلاث خانات

const publicSale = (sale: ISale) => ({ // البيانات التي نرسلها للواجهة، بدون سعر الشراء
  id: String(sale._id), // الرقم المعرف
  number: sale.number, // رقم الفاتورة
  cashierName: sale.cashierName, // البائع
  items: sale.items.map(({ name, specs, unit, price, quantity, total }) => ({ name, specs, unit, price, quantity, total })), // المنتجات
  net: sale.net, // قبل الضريبة
  vat: sale.vat, // الضريبة
  vatRate: sale.vatRate, // نسبتها
  total: sale.total, // الإجمالي
  payment: sale.payment, // طريقة الدفع
  received: sale.received, // المستلم
  change: sale.change, // الباقي
  createdAt: sale.createdAt, // وقت البيع
}); // نهاية الدالة

const changeStock = async (id: unknown, amount: number): Promise<boolean> => { // زيادة الكمية أو نقصها، ويرجع false إذا لا تكفي
  for (let attempt = 0; attempt < 10; attempt++) { // نعيد المحاولة إذا غيّر شخص آخر الكمية في نفس اللحظة
    const product = await productModel.findById(id); // الكمية الحالية
    if (!product) return false; // المنتج محذوف
    const quantity = roundQuantity(product.quantity + amount); // الكمية الجديدة
    if (quantity < 0) return false; // لا تكفي
    const result = await productModel.updateOne({ _id: product._id, quantity: product.quantity }, { $set: { quantity } }); // نحفظ فقط إذا لم تتغير منذ قراءتها
    if (result.matchedCount) return true; // نجح التغيير
  } // نهاية المحاولات
  return false; // لم ينجح بعد كل المحاولات
}; // نهاية الدالة

const readItems = async (items: SaleParams["items"]): Promise<string | ISaleItem[]> => { // فحص السلة، ويرجع رسالة الخطأ أو أسطر الفاتورة
  if (!Array.isArray(items) || items.length === 0) return "السلة فارغة"; // لا توجد منتجات
  if (items.length > MAX_ITEMS) return `الفاتورة بحد أقصى ${MAX_ITEMS} منتج`; // عدد كبير
  const quantities = new Map<string, number>(); // نجمع الكمية إذا تكرر نفس المنتج
  for (const item of items) { // المرور على كل منتج
    const quantity = item?.quantity; // الكمية المطلوبة
    if (!mongoose.isValidObjectId(item?.productId) || typeof quantity !== "number" || !Number.isFinite(quantity) || roundQuantity(quantity) <= 0) { // بيانات غير صحيحة
      return "الكمية غير صحيحة"; // نرجع الخطأ
    } // نهاية الشرط
    const id = String(item.productId); // رقم المنتج
    quantities.set(id, roundQuantity((quantities.get(id) ?? 0) + quantity)); // إضافة الكمية
  } // نهاية المرور
  const products = await productModel.find({ _id: { $in: [...quantities.keys()] } }); // جلب المنتجات من القاعدة
  const found = new Map<string, IProduct>(products.map((product) => [String(product._id), product])); // ترتيبها حسب الرقم
  const lines: ISaleItem[] = []; // أسطر الفاتورة
  for (const [id, quantity] of quantities) { // المرور على السلة
    const product = found.get(id); // بيانات المنتج
    if (!product) return "أحد المنتجات لم يعد موجودًا"; // محذوف
    const whole = product.unit === "piece" || product.unit === "box"; // القطعة والعلبة بدون كسور
    if (whole && !Number.isInteger(quantity)) return `كمية «${product.name}» يجب أن تكون بدون كسور`; // كسر غير مسموح
    if (quantity > product.quantity) return `المتوفر من «${product.name}» هو ${product.quantity} فقط`; // لا تكفي
    lines.push({ // إضافة السطر بالسعر المحفوظ في القاعدة
      product: product._id as ISaleItem["product"], // رقم المنتج
      name: product.name, // الاسم
      specs: product.specs, // المواصفات
      unit: product.unit, // الوحدة
      price: product.price, // سعر البيع
      cost: product.cost, // سعر الشراء
      quantity, // الكمية
      total: roundMoney(product.price * quantity), // إجمالي السطر
    }); // نهاية السطر
  } // نهاية المرور
  return lines; // نرجع الأسطر
}; // نهاية الدالة

export const createSale = async (params: SaleParams, user: IUser) => { // تسجيل عملية بيع
  const { requestId, payment } = params; // رقم الطلب وطريقة الدفع
  if (typeof requestId !== "string" || !requestId || requestId.length > 100) return { statusCode: 400, data: "الطلب غير صحيح" }; // رقم الطلب ناقص
  const previous = await saleModel.findOne({ requestId, cashier: user._id as ISale["cashier"] }); // هل سجلنا هذا الطلب من قبل
  if (previous) return { statusCode: 200, data: publicSale(previous) }; // نعم، نرجع نفس الفاتورة بدون بيع جديد
  if (!PAYMENTS.includes(payment)) return { statusCode: 400, data: "اختر طريقة الدفع" }; // طريقة غير معروفة

  const items = await readItems(params.items); // فحص السلة
  if (typeof items === "string") return { statusCode: 400, data: items }; // نرجع الخطأ إن وجد
  const total = roundMoney(items.reduce((sum, item) => sum + item.total, 0)); // الإجمالي شامل الضريبة
  if (params.expectedTotal !== total) return { statusCode: 400, data: "تغيرت الأسعار، راجع الإجمالي ثم أكمل البيع" }; // المدير غيّر سعرًا أثناء البيع
  const vat = roundMoney((total * VAT_RATE) / (100 + VAT_RATE)); // استخراج الضريبة من الإجمالي
  const received = payment === "cash" ? params.received : total; // الشبكة تدفع المبلغ كاملًا
  if (typeof received !== "number" || !Number.isFinite(received) || roundMoney(received) < total) { // المبلغ لا يكفي
    return { statusCode: 400, data: "المبلغ المستلم أقل من الإجمالي" }; // نرجع الخطأ
  } // نهاية الشرط

  const taken: ISaleItem[] = []; // المنتجات التي نقصت كميتها
  const giveBack = async () => { // إرجاع الكميات إذا لم يكتمل البيع
    for (const item of taken) await changeStock(item.product, item.quantity); // إرجاع كل كمية
  }; // نهاية الدالة
  try { // نحاول تسجيل البيع
    for (const item of items) { // المرور على المنتجات
      if (!(await changeStock(item.product, -item.quantity))) { // إذا باعها كاشير آخر قبلنا
        await giveBack(); // إرجاع ما نقص
        return { statusCode: 400, data: `الكمية المتوفرة من «${item.name}» لم تعد تكفي` }; // نرجع الخطأ
      } // نهاية الشرط
      taken.push(item); // تم نقص كميته
    } // نهاية المرور
    const sale = await saleModel.create({ // حفظ الفاتورة
      number: await nextNumber("sale"), // الرقم التالي
      requestId, // رقم الطلب
      cashier: user._id as ISale["cashier"], // البائع
      cashierName: `${user.firstName} ${user.lastName}`, // اسمه
      items, // المنتجات
      net: roundMoney(total - vat), // قبل الضريبة
      vat, // الضريبة
      vatRate: VAT_RATE, // نسبتها
      total, // الإجمالي
      payment, // طريقة الدفع
      received: roundMoney(received), // المستلم
      change: roundMoney(received - total), // الباقي
    }); // نهاية الحفظ
    return { statusCode: 201, data: publicSale(sale) }; // نرجع الفاتورة
  } catch (err) { // إذا صار خطأ أثناء الحفظ
    await giveBack(); // إرجاع الكميات
    throw err; // الراوتر يعرض الخطأ
  } // نهاية المحاولة
}; // نهاية الدالة

export const getSales = async (user: IUser) => { // سجل الفواتير
  const filter = user.role === "admin" ? {} : { cashier: user._id as ISale["cashier"] }; // المدير يرى الكل، والكاشير يرى فواتيره فقط
  const sales = await saleModel.find(filter).sort({ number: -1 }).limit(LIST_LIMIT); // الأحدث أولًا
  return { statusCode: 200, data: sales.map(publicSale) }; // نرجع القائمة
}; // نهاية الدالة
