import { saleModel, type ISaleItem } from "../models/saleModel.js"; // نموذج الفاتورة

const DAY = 24 * 60 * 60 * 1000; // طول اليوم بالميلي ثانية
const OFFSET = 3 * 60 * 60 * 1000; // توقيت السعودية يسبق التوقيت العالمي بثلاث ساعات
const MAX_DAYS = 731; // أطول فترة: سنتان
const DAILY_LIMIT = 62; // إذا زادت الفترة عن شهرين نجمع بالأشهر
const TOP_LIMIT = 10; // عدد المنتجات الأكثر مبيعًا

interface ProductRow { // مجموع منتج في الفترة
  name: string; // الاسم
  specs: string; // المواصفات
  unit: string; // وحدة البيع
  quantity: number; // الكمية بعد المرتجع
  sales: number; // المبيعات شاملة الضريبة بعد المرتجع
  profit: number; // الربح منه
} // نهاية الواجهة

const roundMoney = (value: number) => Math.round(value * 100 + 1e-6) / 100; // تقريب المبلغ إلى هللتين
const withoutVat = (value: number, rate: number) => (value * 100) / (100 + rate); // إزالة الضريبة من مبلغ شامل لها، وسعر الشراء شامل مثل سعر البيع
const dayOf = (date: Date) => new Date(date.getTime() + OFFSET).toISOString().slice(0, 10); // يوم العملية بتوقيت السعودية

const readDay = (value: unknown) => { // تحويل نص التاريخ إلى بداية اليوم بتوقيت السعودية، أو null إذا كان غير صحيح
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null; // الشكل غير صحيح
  const time = Date.parse(`${value}T00:00:00Z`) - OFFSET; // بداية اليوم
  return Number.isNaN(time) || dayOf(new Date(time)) !== value ? null : time; // تاريخ غير موجود مثل 31 فبراير
}; // نهاية الدالة

export const getReport = async (fromText: unknown, toText: unknown) => { // تقرير المبيعات والأرباح لفترة
  const from = readDay(fromText); // بداية الفترة
  const lastDay = readDay(toText); // آخر يوم فيها
  if (from === null || lastDay === null) return { statusCode: 400, data: "اختر تاريخ البداية والنهاية" }; // تاريخ ناقص
  if (from > lastDay) return { statusCode: 400, data: "تاريخ البداية بعد تاريخ النهاية" }; // ترتيب خاطئ
  const days = Math.round((lastDay - from) / DAY) + 1; // عدد الأيام
  if (days > MAX_DAYS) return { statusCode: 400, data: "الفترة بحد أقصى سنتان" }; // فترة طويلة
  const range = { $gte: new Date(from), $lt: new Date(lastDay + DAY) }; // من بداية أول يوم إلى نهاية آخر يوم
  const inRange = (date: Date) => date >= range.$gte && date < range.$lt; // هل العملية داخل الفترة

  const monthly = days > DAILY_LIMIT; // نجمع بالأشهر أو بالأيام
  const periods = new Map<string, { sales: number; vat: number; cost: number }>(); // مجموع كل يوم أو شهر
  const keyOf = (day: string) => (monthly ? day.slice(0, 7) : day); // اسم اليوم أو الشهر
  for (let i = 0; i < days; i++) periods.set(keyOf(dayOf(new Date(from + i * DAY))), { sales: 0, vat: 0, cost: 0 }); // كل الأيام تظهر حتى التي بدون مبيعات

  const totals = { count: 0, sales: 0, refunds: 0, vat: 0, cost: 0, cash: 0, card: 0 }; // مجاميع الفترة
  const products = new Map<string, ProductRow>(); // مجاميع المنتجات

  const addProduct = (item: ISaleItem, quantity: number, total: number, vatRate: number) => { // إضافة بيع أو إرجاع إلى منتجه، والإرجاع بالسالب
    const id = String(item.product); // رقم المنتج
    const row = products.get(id) ?? { name: item.name, specs: item.specs, unit: item.unit, quantity: 0, sales: 0, profit: 0 }; // مجموعه حتى الآن
    row.quantity += quantity; // الكمية
    row.sales += total; // المبيعات
    row.profit += withoutVat(total - item.cost * quantity, vatRate); // البيع ناقص الشراء، وكلاهما بدون الضريبة
    products.set(id, row); // حفظ المجموع
  }; // نهاية الدالة

  const addPeriod = (date: Date, sales: number, vat: number, cost: number) => { // إضافة عملية إلى يومها، والإرجاع بالسالب
    const period = periods.get(keyOf(dayOf(date)))!; // اليوم أو الشهر
    period.sales += sales; // المبيعات
    period.vat += vat; // الضريبة
    period.cost += cost; // التكلفة
    totals.vat += vat; // مجموع الضريبة
    totals.cost += cost; // مجموع التكلفة
  }; // نهاية الدالة

  const sales = await saleModel.find({ $or: [{ createdAt: range }, { "refunds.createdAt": range }] }).sort({ number: 1 }).lean(); // الفواتير التي فيها بيع أو إرجاع خلال الفترة
  for (const sale of sales) { // المرور على الفواتير
    if (inRange(sale.createdAt)) { // البيع داخل الفترة
      totals.count += 1; // عدد الفواتير
      totals.sales += sale.total; // المبيعات
      totals[sale.payment] += sale.total; // حسب طريقة الدفع
      addPeriod(sale.createdAt, sale.total, sale.vat, sale.items.reduce((sum, item) => sum + withoutVat(item.cost * item.quantity, sale.vatRate), 0)); // إضافته إلى يومه
      for (const item of sale.items) addProduct(item, item.quantity, item.total, sale.vatRate); // إضافة منتجاته
    } // نهاية البيع
    for (const refund of sale.refunds ?? []) { // المرور على المرتجعات
      if (!inRange(refund.createdAt)) continue; // خارج الفترة
      totals.refunds += refund.total; // المرتجعات
      totals[sale.payment] -= refund.total; // تنقص من طريقة الدفع نفسها
      addPeriod(refund.createdAt, -refund.total, -refund.vat, -refund.items.reduce((sum, line) => sum + withoutVat(sale.items[line.line]!.cost * line.quantity, sale.vatRate), 0)); // تنقص من يوم الإرجاع
      for (const line of refund.items) addProduct(sale.items[line.line]!, -line.quantity, -line.total, sale.vatRate); // تنقص من منتجاتها
    } // نهاية المرتجعات
  } // نهاية المرور

  const net = roundMoney(totals.sales - totals.refunds); // صافي المبيعات
  const vat = roundMoney(totals.vat); // صافي الضريبة
  const cost = roundMoney(totals.cost); // تكلفة البضاعة المباعة
  return { // نرجع التقرير
    statusCode: 200, // نجاح
    data: { // بيانات التقرير
      count: totals.count, // عدد الفواتير
      average: totals.count ? roundMoney(totals.sales / totals.count) : 0, // متوسط الفاتورة
      sales: roundMoney(totals.sales), // المبيعات قبل المرتجعات
      refunds: roundMoney(totals.refunds), // المرتجعات
      net, // الصافي
      vat, // الضريبة
      cost, // التكلفة
      profit: roundMoney(net - vat - cost), // الربح
      cash: roundMoney(totals.cash), // صافي النقدي
      card: roundMoney(totals.card), // صافي الشبكة
      monthly, // هل التفاصيل بالأشهر
      periods: [...periods].map(([date, p]) => ({ date, sales: roundMoney(p.sales), profit: roundMoney(p.sales - p.vat - p.cost) })), // تفاصيل الأيام أو الأشهر
      products: [...products.values()].filter((p) => p.sales > 0).sort((a, b) => b.sales - a.sales).slice(0, TOP_LIMIT) // الأكثر مبيعًا
        .map((p) => ({ ...p, quantity: Math.round(p.quantity * 1000) / 1000, sales: roundMoney(p.sales), profit: roundMoney(p.profit) })), // بأرقام مقربة
    }, // نهاية البيانات
  }; // نهاية الرد
}; // نهاية الدالة
