import mongoose from "mongoose"; // لفحص الرقم المعرف
import { nextNumber } from "../models/counterModel.js"; // عداد أرقام الفواتير
import { productModel, type IProduct } from "../models/productModel.js"; // نموذج المنتج
import { PAYMENTS, saleModel, type ISale, type IRefund, type ISaleItem, type Payment } from "../models/saleModel.js"; // نموذج الفاتورة
import type { IUser } from "../models/userModel.js"; // نوع المستخدم
import { changeStock, recordMovement, roundQuantity } from "./stockService.js"; // دوال المخزون
import { notify } from "./live.js"; // التحديث المباشر
import { DAY, readDay } from "./period.js"; // دوال التاريخ

const VAT_RATE = 15; // نسبة الضريبة، والأسعار شاملة لها
const MAX_ITEMS = 200; // أكثر عدد منتجات في الفاتورة
const LIST_LIMIT = 200; // عدد الفواتير المعروضة في السجل
const MAX_LIST = 5000; // أكثر عدد يمكن عرضه بزر عرض المزيد
const CASHIER_DISCOUNT = 10; // أعلى خصم للكاشير بالنسبة المئوية، والمدير بدون حد

interface SaleParams { // البيانات القادمة من شاشة البيع
  requestId: string; // رقم الطلب
  items: { productId: string; quantity: number }[]; // المنتجات والكميات، والسعر نأخذه من القاعدة
  payment: Payment; // طريقة الدفع
  received?: number; // المبلغ المستلم نقدًا
  discount?: { kind: "percent" | "amount"; value: number }; // الخصم إن وجد: نسبة أو مبلغ
  expectedTotal: number; // الإجمالي الذي ظهر للكاشير
} // نهاية الواجهة

interface RefundParams { // البيانات القادمة من نموذج الإرجاع
  requestId: string; // رقم الطلب
  items: { line: number; quantity: number }[]; // رقم السطر والكمية المرتجعة
  reason: string; // السبب
} // نهاية الواجهة

const roundMoney = (value: number) => Math.round(value * 100 + 1e-6) / 100; // تقريب المبلغ إلى هللتين
const vatOf = (total: number, rate: number) => roundMoney((total * rate) / (100 + rate)); // استخراج الضريبة من مبلغ شامل لها
const returnedTotal = (item: ISaleItem, quantity: number) => roundMoney((item.total * quantity) / item.quantity); // قيمة كمية مرتجعة من السطر
const returnedQuantity = (sale: ISale, line: number) => // مجموع ما رجع من سطر في الفاتورة
  roundQuantity(sale.refunds.flatMap((refund) => refund.items).filter((item) => item.line === line).reduce((sum, item) => sum + item.quantity, 0)); // جمع كل العمليات السابقة

const publicSale = (sale: ISale) => ({ // البيانات التي نرسلها للواجهة، بدون سعر الشراء
  id: String(sale._id), // الرقم المعرف
  number: sale.number, // رقم الفاتورة
  cashierName: sale.cashierName, // البائع
  items: sale.items.map(({ name, specs, unit, price, quantity, total }, line) => ({ name, specs, unit, price, quantity, gross: roundMoney(price * quantity), total, returned: returnedQuantity(sale, line) })), // المنتجات وما رجع منها
  discount: sale.discount, // الخصم
  net: sale.net, // قبل الضريبة
  vat: sale.vat, // الضريبة
  vatRate: sale.vatRate, // نسبتها
  total: sale.total, // الإجمالي
  payment: sale.payment, // طريقة الدفع
  received: sale.received, // المستلم
  change: sale.change, // الباقي
  refunds: sale.refunds.map(({ total, vat, reason, userName, createdAt }) => ({ total, vat, reason, userName, createdAt })), // عمليات الإرجاع
  createdAt: sale.createdAt, // وقت البيع
}); // نهاية الدالة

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

const readDiscount = (discount: SaleParams["discount"], subtotal: number, isAdmin: boolean): number | string => { // حساب مبلغ الخصم، ويرجع نصًا إذا كان غير مقبول
  if (!discount) return 0; // لا يوجد خصم
  const { kind, value } = discount; // نوعه وقيمته
  if ((kind !== "percent" && kind !== "amount") || typeof value !== "number" || !Number.isFinite(value) || value < 0) return "الخصم غير صحيح"; // بيانات غير مقبولة
  const amount = roundMoney(kind === "percent" ? (subtotal * value) / 100 : value); // تحويله إلى مبلغ
  if (amount > subtotal) return "الخصم أكبر من الإجمالي"; // لا يمكن أن يصبح الإجمالي سالبًا
  if (!isAdmin && amount > roundMoney((subtotal * CASHIER_DISCOUNT) / 100)) return `أعلى خصم للكاشير ${CASHIER_DISCOUNT}%`; // تجاوز حده
  return amount; // نرجع المبلغ
}; // نهاية الدالة

const shareDiscount = (items: ISaleItem[], discount: number, subtotal: number) => { // توزيع الخصم على المنتجات حسب قيمتها، حتى يكون الإرجاع والربح صحيحين
  let sum = 0; // مجموع الأسطر حتى الآن
  let given = 0; // الخصم الموزع حتى الآن
  for (const item of items) { // المرور على الأسطر
    sum += item.total; // إضافة السطر
    const share = roundMoney(roundMoney((discount * sum) / subtotal) - given); // نصيبه، بالفرق حتى لا يضيع أي جزء من الريال
    given = roundMoney(given + share); // تحديث الموزع
    item.total = roundMoney(item.total - share); // إجمالي السطر بعد الخصم
  } // نهاية المرور
}; // نهاية الدالة

export const createSale = async (params: SaleParams, user: IUser) => { // تسجيل عملية بيع
  const { requestId, payment } = params; // رقم الطلب وطريقة الدفع
  if (typeof requestId !== "string" || !requestId || requestId.length > 100) return { statusCode: 400, data: "الطلب غير صحيح" }; // رقم الطلب ناقص
  const previous = await saleModel.findOne({ requestId, cashier: user._id as ISale["cashier"] }); // هل سجلنا هذا الطلب من قبل
  if (previous) return { statusCode: 200, data: publicSale(previous) }; // نعم، نرجع نفس الفاتورة بدون بيع جديد
  if (!PAYMENTS.includes(payment)) return { statusCode: 400, data: "اختر طريقة الدفع" }; // طريقة غير معروفة

  const items = await readItems(params.items); // فحص السلة
  if (typeof items === "string") return { statusCode: 400, data: items }; // نرجع الخطأ إن وجد
  const subtotal = roundMoney(items.reduce((sum, item) => sum + item.total, 0)); // الإجمالي قبل الخصم
  const discount = readDiscount(params.discount, subtotal, user.role === "admin"); // مبلغ الخصم
  if (typeof discount === "string") return { statusCode: 400, data: discount }; // نرجع الخطأ إن وجد
  if (discount > 0) shareDiscount(items, discount, subtotal); // توزيعه على المنتجات
  const total = roundMoney(subtotal - discount); // الإجمالي شامل الضريبة بعد الخصم
  if (params.expectedTotal !== total) return { statusCode: 400, data: "تغيرت الأسعار، راجع الإجمالي ثم أكمل البيع" }; // المدير غيّر سعرًا أثناء البيع
  const vat = vatOf(total, VAT_RATE); // استخراج الضريبة من الإجمالي
  const received = payment === "cash" ? params.received : total; // الشبكة تدفع المبلغ كاملًا
  if (typeof received !== "number" || !Number.isFinite(received) || roundMoney(received) < total) { // المبلغ لا يكفي
    return { statusCode: 400, data: "المبلغ المستلم أقل من الإجمالي" }; // نرجع الخطأ
  } // نهاية الشرط

  const taken: { item: ISaleItem; after: number }[] = []; // المنتجات التي نقصت كميتها، والمتبقي منها
  const giveBack = async () => { // إرجاع الكميات إذا لم يكتمل البيع
    for (const { item } of taken) await changeStock(item.product, item.quantity); // إرجاع كل كمية
  }; // نهاية الدالة
  let sale: ISale; // الفاتورة
  try { // نحاول تسجيل البيع
    for (const item of items) { // المرور على المنتجات
      const after = await changeStock(item.product, -item.quantity); // إنقاص الكمية
      if (after === null) { // إذا باعها كاشير آخر قبلنا
        await giveBack(); // إرجاع ما نقص
        return { statusCode: 400, data: `الكمية المتوفرة من «${item.name}» لم تعد تكفي` }; // نرجع الخطأ
      } // نهاية الشرط
      taken.push({ item, after }); // تم نقص كميته
    } // نهاية المرور
    sale = await saleModel.create({ // حفظ الفاتورة
      number: await nextNumber("sale"), // الرقم التالي
      requestId, // رقم الطلب
      cashier: user._id as ISale["cashier"], // البائع
      cashierName: `${user.firstName} ${user.lastName}`, // اسمه
      items, // المنتجات
      discount, // الخصم
      net: roundMoney(total - vat), // قبل الضريبة
      vat, // الضريبة
      vatRate: VAT_RATE, // نسبتها
      total, // الإجمالي
      payment, // طريقة الدفع
      received: roundMoney(received), // المستلم
      change: roundMoney(received - total), // الباقي
    }); // نهاية الحفظ
  } catch (err) { // إذا صار خطأ أثناء الحفظ
    await giveBack(); // إرجاع الكميات
    throw err; // الراوتر يعرض الخطأ
  } // نهاية المحاولة
  for (const { item, after } of taken) { // تسجيل حركة لكل منتج
    await recordMovement({ id: item.product, name: item.name, specs: item.specs, unit: item.unit }, "sale", -item.quantity, after, user, "", sale.number); // حركة بيع
  } // نهاية المرور
  notify("products", "sales"); // تحديث كل الأجهزة
  return { statusCode: 201, data: publicSale(sale) }; // نرجع الفاتورة
}; // نهاية الدالة

interface SaleFilters { // شروط عرض الفواتير القادمة من الرابط
  refunded?: unknown; // المرتجعات فقط
  from?: unknown; // من يوم
  to?: unknown; // إلى يوم
  limit?: unknown; // العدد المطلوب
} // نهاية الواجهة

export const getSales = async (user: IUser, { refunded, from, to, limit }: SaleFilters) => { // سجل الفواتير
  const start = from ? readDay(from) : undefined; // بداية الفترة، اختيارية
  const lastDay = to ? readDay(to) : undefined; // آخر يوم فيها، اختياري
  if (start === null || lastDay === null) return { statusCode: 400, data: "التاريخ غير صحيح" }; // تاريخ غير مقبول
  if (start !== undefined && lastDay !== undefined && start > lastDay) return { statusCode: 400, data: "تاريخ البداية بعد تاريخ النهاية" }; // ترتيب خاطئ
  const createdAt = { // شرط التاريخ
    ...(start === undefined ? {} : { $gte: new Date(start) }), // من بداية أول يوم
    ...(lastDay === undefined ? {} : { $lt: new Date(lastDay + DAY) }), // إلى نهاية آخر يوم
  }; // نهاية الشرط
  const filter = { // شروط البحث
    ...(user.role === "admin" ? {} : { cashier: user._id as ISale["cashier"] }), // المدير يرى الكل، والكاشير يرى فواتيره فقط
    ...(refunded === "1" ? { "refunds.0": { $exists: true } } : {}), // الفواتير التي فيها إرجاع فقط
    ...(Object.keys(createdAt).length > 0 ? { createdAt } : {}), // الفترة إن وجدت
  }; // نهاية الشروط
  const count = Math.min(Math.max(Math.floor(Number(limit)) || LIST_LIMIT, 1), MAX_LIST); // العدد المطلوب ضمن الحدود
  const sales = await saleModel.find(filter).sort({ number: -1 }).limit(count); // الأحدث أولًا
  return { statusCode: 200, data: sales.map(publicSale) }; // نرجع القائمة
}; // نهاية الدالة

export const getSaleByNumber = async (number: number) => { // البحث برقم الفاتورة، لأي كاشير حتى يخدم العميل
  const sale = Number.isSafeInteger(number) ? await saleModel.findOne({ number }) : null; // البحث
  if (!sale) return { statusCode: 404, data: "لا توجد فاتورة بهذا الرقم" }; // غير موجودة
  return { statusCode: 200, data: publicSale(sale) }; // نرجع الفاتورة
}; // نهاية الدالة

export const refundSale = async (id: string, params: RefundParams, user: IUser) => { // إرجاع منتجات من فاتورة
  const { requestId, items } = params; // رقم الطلب والمنتجات
  const reason = typeof params.reason === "string" ? params.reason.trim() : ""; // السبب
  if (typeof requestId !== "string" || !requestId || requestId.length > 100) return { statusCode: 400, data: "الطلب غير صحيح" }; // رقم الطلب ناقص
  if (!reason || reason.length > 200) return { statusCode: 400, data: "اكتب سبب الإرجاع، وبحد أقصى 200 حرف" }; // السبب مطلوب
  if (!Array.isArray(items) || items.length === 0) return { statusCode: 400, data: "اختر المنتجات المرتجعة" }; // لا توجد منتجات

  for (let attempt = 0; attempt < 10; attempt++) { // نعيد المحاولة إذا سجل شخص آخر إرجاعًا في نفس اللحظة
    const sale = mongoose.isValidObjectId(id) ? await saleModel.findById(id) : null; // البحث عن الفاتورة
    if (!sale) return { statusCode: 404, data: "الفاتورة غير موجودة" }; // غير موجودة
    if (sale.refunds.some((refund) => refund.requestId === requestId)) return { statusCode: 200, data: publicSale(sale) }; // سجلناه من قبل، فلا نكرره

    const lines: IRefund["items"] = []; // أسطر الإرجاع
    for (const { line, quantity } of items) { // المرور على المنتجات
      const item = Number.isInteger(line) ? sale.items[line] : undefined; // السطر في الفاتورة
      if (!item || lines.some((other) => other.line === line)) return { statusCode: 400, data: "المنتجات المرتجعة غير صحيحة" }; // سطر غير موجود أو مكرر
      if (typeof quantity !== "number" || !Number.isFinite(quantity) || roundQuantity(quantity) <= 0) return { statusCode: 400, data: "الكمية غير صحيحة" }; // رقم غير مقبول
      const amount = roundQuantity(quantity); // الكمية المرتجعة
      if ((item.unit === "piece" || item.unit === "box") && !Number.isInteger(amount)) return { statusCode: 400, data: `كمية «${item.name}» يجب أن تكون بدون كسور` }; // كسر غير مسموح
      const before = returnedQuantity(sale, line); // ما رجع من قبل
      const after = roundQuantity(before + amount); // المجموع بعد هذا الإرجاع
      if (after > item.quantity) return { statusCode: 400, data: `المتبقي للإرجاع من «${item.name}» هو ${roundQuantity(item.quantity - before)} فقط` }; // أكثر مما اشترى
      lines.push({ line, quantity: amount, total: roundMoney(returnedTotal(item, after) - returnedTotal(item, before)) }); // المبلغ بالفرق حتى لا يضيع أي جزء من الريال
    } // نهاية المرور

    const total = roundMoney(lines.reduce((sum, line) => sum + line.total, 0)); // المبلغ الذي يرجع للعميل
    const refund: IRefund = { // بيانات الإرجاع
      requestId, // رقم الطلب
      items: lines, // المنتجات
      total, // المبلغ
      vat: vatOf(total, sale.vatRate), // الضريبة منه
      reason, // السبب
      userName: `${user.firstName} ${user.lastName}`, // من نفذه
      createdAt: new Date(), // وقته
    }; // نهاية البيانات
    const free = `refunds.${sale.refunds.length}`; // مكان الإرجاع الجديد في الفاتورة
    const result = await saleModel.updateOne({ _id: sale._id, [free]: { $exists: false } }, { $push: { refunds: refund } }); // نحفظ فقط إذا لم يسبقنا أحد
    if (!result.matchedCount) continue; // سبقنا شخص آخر، نعيد الفحص من البداية

    for (const line of lines) { // إرجاع الكميات إلى المخزون
      const item = sale.items[line.line]!; // المنتج
      const after = await changeStock(item.product, line.quantity); // زيادة الكمية، أو null إذا حذف المدير المنتج
      if (after !== null) await recordMovement({ id: item.product, name: item.name, specs: item.specs, unit: item.unit }, "refund", line.quantity, after, user, reason, sale.number); // حركة إرجاع
    } // نهاية المرور
    notify("products", "sales"); // تحديث كل الأجهزة
    sale.refunds.push(refund); // إضافته للنسخة التي نرجعها
    return { statusCode: 201, data: publicSale(sale) }; // نرجع الفاتورة بعد الإرجاع
  } // نهاية المحاولات
  return { statusCode: 400, data: "تعذر تسجيل الإرجاع، حاول مرة ثانية" }; // لم ينجح
}; // نهاية الدالة
