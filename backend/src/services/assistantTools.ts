import { categoryModel, type ICategory } from "../models/categoryModel.js"; // نموذج التصنيف
import { productModel, UNITS, type IProduct, type Unit } from "../models/productModel.js"; // نموذج المنتج
import { saleModel } from "../models/saleModel.js"; // نموذج الفاتورة
import { DAY, dayOf } from "./period.js"; // دوال التاريخ
import { getReport } from "./reportService.js"; // التقرير

const VAT = 15; // نسبة الضريبة، والأسعار شاملة لها
const MAX_CHANGES = 30; // أكثر عدد تغييرات في البطاقة
const MAX_ROWS = 40; // أكثر عدد منتجات نرسله لخدمة الذكاء
const UNIT_NAMES: Record<Unit, string> = { piece: "قطعة", box: "علبة", kg: "كيلو", meter: "متر" }; // أسماء الوحدات

export interface Change { // تعديل أو حذف يقترحه المساعد
  kind: "edit_product" | "add_stock" | "correct_stock" | "delete_product" | "rename_category" | "delete_category"; // نوعه
  id: string; // رقم المنتج أو التصنيف
  name: string; // اسمه الحالي
  lines: { label: string; before: string; after: string }[]; // ما سيتغير، للعرض في البطاقة
  values: Record<string, string | number>; // القيم الجديدة
  expected: Record<string, string | number>; // القيم الحالية، حتى لا نحفظ إذا تغيرت بعد تجهيز البطاقة
  askImage: boolean; // هل نطلب صورة جديدة
  imageUrl: string; // رابط الصورة إن ذكر
} // نهاية الواجهة

export interface Draft { // ما يقترحه المساعد، ولا ينفذ إلا بضغطة المدير
  categories: string[]; // تصنيفات جديدة
  products: { name: string; specs: string; category: string; categoryId: string; barcode: string; unit: Unit; price: number | null; cost: number | null; quantity: number | null; minQuantity: number; imageUrl: string }[]; // منتجات جديدة، والناقص يكمله المدير
  changes: Change[]; // تعديلات وحذف
} // نهاية الواجهة

type Args = Record<string, unknown>; // المدخلات القادمة من خدمة الذكاء، ونفحصها قبل استخدامها
interface Tool { // أداة يستطيع المساعد طلبها
  description: string; // متى تستخدم
  parameters: Record<string, unknown>; // مدخلاتها
  estimate?: boolean; // هل نتيجتها تقديرية
  run: (args: Args, draft: Draft) => Promise<unknown>; // تنفيذها
} // نهاية الواجهة

const text = (value: unknown, max = 100) => (typeof value === "string" ? value.trim().slice(0, max) : ""); // قراءة نص
const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null); // قراءة رقم، أو null
const linkOf = (value: unknown) => (/^https?:\/\//i.test(text(value, 2000)) ? text(value, 2000) : ""); // رابط صورة، أو فارغ
const listOf = (value: unknown) => (Array.isArray(value) ? value.slice(0, MAX_CHANGES).map((item) => (item && typeof item === "object" ? item : { value: item }) as Args) : []); // قراءة قائمة طلبات
const round = (value: number) => Math.round(value * 100) / 100; // خانتان بعد الفاصلة
const withoutVat = (value: number) => (value * 100) / (100 + VAT); // إزالة الضريبة

const simple = (value: string) => value.toLowerCase().replace(/[\u064B-\u0652]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي") // توحيد الحروف المتشابهة
  .split(/\s+/).map((word) => word.replace(/^ال(?=..)/, "")).join(" ").trim(); // وحذف «ال» حتى نجد «العصيرات» و«عصيرات»

const daysArg = (value: unknown, fallback: number) => Math.min(Math.max(Math.round(number(value) ?? fallback), 1), 365); // عدد أيام بين 1 و 365
const label = (product: IProduct) => (product.specs ? `${product.name} (${product.specs})` : product.name); // الاسم مع المواصفات
const categoryName = (product: IProduct) => (product.category as unknown as ICategory | null)?.name ?? ""; // اسم التصنيف بعد جلبه
const ageOf = (product: IProduct) => (Date.now() - (product._id as { getTimestamp: () => Date }).getTimestamp().getTime()) / DAY; // عمر المنتج في النظام بالأيام

const search = async (query: string) => { // البحث عن منتجات بالاسم أو المواصفات أو التصنيف أو الباركود
  const words = simple(query).split(" ").filter(Boolean); // كلمات البحث
  const products = await productModel.find().sort({ name: 1, specs: 1 }).populate("category"); // كل المنتجات
  return products.filter((product) => { // المطابق منها
    const all = simple(`${product.name} ${product.specs} ${categoryName(product)} ${product.barcode ?? ""}`); // نص المنتج
    return words.every((word) => all.includes(word)); // يحتوي كل الكلمات
  }); // نهاية التصفية
}; // نهاية الدالة

const findOne = (products: IProduct[], value: unknown): IProduct | string => { // تحديد منتج واحد برقمه أو اسمه، أو رسالة إذا لم يتضح
  const wanted = text(value); // المكتوب
  const byId = products.find((p) => String(p._id) === wanted); // بالرقم
  if (byId) return byId; // وجدناه
  if (!wanted) return "منتج بدون اسم"; // ناقص
  const exact = products.filter((p) => [label(p), p.name, `${p.name} ${p.specs}`].some((name) => simple(name) === simple(wanted))); // نفس الاسم تمامًا
  const words = simple(wanted).split(" "); // كلمات الاسم
  const found = exact.length > 0 ? exact : products.filter((p) => words.every((word) => simple(label(p)).includes(word))); // أو اسم قريب
  if (found.length === 1) return found[0]!; // واضح
  return found.length === 0 ? `لا يوجد منتج باسم «${wanted}»` : `«${wanted}» يطابق أكثر من منتج: ${found.slice(0, 8).map(label).join("، ")}. اسأل المستخدم أيها يقصد`; // غير واضح
}; // نهاية الدالة

const soldSince = async (since: Date) => { // الكمية المباعة من كل منتج منذ تاريخ، بعد خصم المرتجع
  const sold = new Map<string, number>(); // رقم المنتج والكمية
  const add = (id: unknown, quantity: number) => sold.set(String(id), (sold.get(String(id)) ?? 0) + quantity); // إضافة كمية
  const sales = await saleModel.find({ createdAt: { $gte: since } }).lean(); // فواتير الفترة
  for (const sale of sales) { // المرور عليها
    for (const item of sale.items) add(item.product, item.quantity); // المباع
    for (const refund of sale.refunds ?? []) for (const line of refund.items) add(sale.items[line.line]!.product, -line.quantity); // ناقص المرتجع
  } // نهاية المرور
  return sold; // نرجع المجاميع
}; // نهاية الدالة

const dates = { from: { type: "string", description: "أول يوم بصيغة YYYY-MM-DD" }, to: { type: "string", description: "آخر يوم بصيغة YYYY-MM-DD" } }; // مدخلات الفترة

export const tools: Record<string, Tool> = { // كل أدوات المساعد
  get_report: { // تقرير فترة
    description: "أرقام فعلية لفترة: المبيعات والربح والضريبة والمرتجعات والخصومات وعدد الفواتير والنقدي والشبكة وأكثر 10 منتجات مبيعًا. للمقارنة بين فترتين استدعها مرتين.", // متى تستخدم
    parameters: { type: "object", properties: dates, required: ["from", "to"] }, // مدخلاتها
    run: async ({ from, to }) => { // التنفيذ
      const { data } = await getReport(from, to); // نفس تقرير صفحة التقارير
      if (typeof data === "string") return { error: data }; // تاريخ غير مقبول
      return { ...data, products: data.products.map((p) => ({ ...p, unit: UNIT_NAMES[p.unit as Unit] })), note: "المبالغ بالريال وفعلية من الفواتير، والربح قبل المصاريف مثل الإيجار والرواتب" }; // نرجع الأرقام
    }, // نهاية التنفيذ
  }, // نهاية الأداة

  find_products: { // البحث عن منتجات
    description: "بيانات المنتجات الحالية: السعر وسعر الشراء والكمية وحد التنبيه وربح الوحدة. بحث فارغ يعني كل المنتجات.", // متى تستخدم
    parameters: { type: "object", properties: { search: { type: "string", description: "اسم المنتج أو مواصفاته أو تصنيفه" }, low_only: { type: "boolean", description: "المنتجات التي نفدت أو وصلت حد التنبيه فقط" } } }, // مدخلاتها
    run: async (args) => { // التنفيذ
      const found = (await search(text(args.search))).filter((p) => args.low_only !== true || p.quantity <= p.minQuantity); // المنتجات المطابقة
      return { // نرجع القائمة
        count: found.length, // عددها كلها
        shown: Math.min(found.length, MAX_ROWS), // عدد المعروض
        products: found.slice(0, MAX_ROWS).map((p) => ({ id: String(p._id), name: label(p), category: categoryName(p), price: p.price, cost: p.cost, quantity: p.quantity, min_quantity: p.minQuantity, unit: UNIT_NAMES[p.unit], unit_profit: round(withoutVat(p.price - p.cost)) })), // بياناتها
        note: "السعران شاملان الضريبة، وربح الوحدة بدونها", // توضيح
      }; // نهاية الرد
    }, // نهاية التنفيذ
  }, // نهاية الأداة

  get_categories: { // التصنيفات
    description: "أسماء التصنيفات الموجودة.", // متى تستخدم
    parameters: { type: "object", properties: {} }, // بدون مدخلات
    run: async () => ({ categories: (await categoryModel.find().sort({ name: 1 })).map((c) => c.name) }), // نرجع الأسماء
  }, // نهاية الأداة

  forecast_stock: { // متى ينفد المنتج وكم نطلب
    description: "تقدير متى ينفد كل منتج من سرعة بيعه، والكمية المقترح طلبها من المورد. استخدمها لسؤال: وش اللي بيخلص، وش أطلب، اكتب طلب للمورد.", // متى تستخدم
    parameters: { type: "object", properties: { search: { type: "string", description: "لمنتجات معينة فقط، اختياري" }, cover_days: { type: "number", description: "كم يومًا تكفي البضاعة الجديدة، والافتراضي 30" } } }, // مدخلاتها
    estimate: true, // نتيجتها تقديرية
    run: async (args) => { // التنفيذ
      const cover = daysArg(args.cover_days, 30); // الأيام المطلوب تغطيتها
      const [products, sold] = await Promise.all([search(text(args.search)), soldSince(new Date(Date.now() - 30 * DAY))]); // المنتجات ومبيعات آخر 30 يومًا
      const rows = products.map((p) => { // حساب كل منتج
        const quantity = Math.max(0, sold.get(String(p._id)) ?? 0); // المباع خلال الفترة
        const age = Math.min(30, Math.max(1, ageOf(p))); // المنتج الجديد نقسم على عمره فقط
        const perDay = quantity / age; // سرعة البيع
        const needed = perDay * cover + p.minQuantity - p.quantity; // ما نحتاجه لتغطية الأيام مع حد التنبيه
        const whole = p.unit === "piece" || p.unit === "box"; // القطعة والعلبة بدون كسور
        return { // نتيجة المنتج
          name: label(p), quantity: p.quantity, unit: UNIT_NAMES[p.unit], sold_last_30_days: round(quantity), sold_per_day: round(perDay), // الأرقام الحالية
          days_left: p.quantity === 0 ? 0 : perDay > 0 ? Math.floor(p.quantity / perDay) : null, // كم يومًا يكفي، أو null إذا لم يُبع
          suggested_order: Math.max(0, whole ? Math.ceil(needed - 1e-9) : round(needed)), // الكمية المقترحة
          few_data: age < 7, // هل البيانات قليلة
        }; // نهاية النتيجة
      }).filter((row) => row.suggested_order > 0 || row.days_left !== null) // نترك ما لا يباع ولا يحتاج طلبًا
        .sort((a, b) => (a.days_left ?? 9999) - (b.days_left ?? 9999)); // الأقرب للنفاد أولًا
      return { cover_days: cover, count: rows.length, products: rows.slice(0, MAX_ROWS), note: "تقدير من مبيعات آخر 30 يومًا وليس أكيدًا. few_data تعني أن المنتج جديد والتقدير ضعيف. days_left فارغة تعني أنه لم يُبع" }; // نرجع القائمة
    }, // نهاية التنفيذ
  }, // نهاية الأداة

  get_idle_products: { // البضاعة الراكدة
    description: "المنتجات المتوفرة التي لم يُبع منها شيء منذ عدد أيام، والمبلغ المحجوز فيها.", // متى تستخدم
    parameters: { type: "object", properties: { days: { type: "number", description: "عدد الأيام بدون بيع، والافتراضي 30" } } }, // مدخلاتها
    run: async (args) => { // التنفيذ
      const days = daysArg(args.days, 30); // عدد الأيام
      const [products, sales] = await Promise.all([search(""), saleModel.find({ createdAt: { $gte: new Date(Date.now() - days * DAY) } }).select("items.product").lean()]); // المنتجات وما بيع
      const sold = new Set(sales.flatMap((sale) => sale.items.map((item) => String(item.product)))); // المنتجات التي بيعت
      const stocked = products.filter((p) => p.quantity > 0 && !sold.has(String(p._id))); // متوفرة ولم تبع
      const idle = stocked.filter((p) => ageOf(p) >= days).sort((a, b) => b.cost * b.quantity - a.cost * a.quantity); // الأكثر مبلغًا أولًا
      return { // نرجع القائمة
        days, count: idle.length, // العدد
        total_money: round(idle.reduce((sum, p) => sum + p.cost * p.quantity, 0)), // مجموع المبلغ المحجوز بسعر الشراء
        products: idle.slice(0, MAX_ROWS).map((p) => ({ name: label(p), quantity: p.quantity, unit: UNIT_NAMES[p.unit], money: round(p.cost * p.quantity) })), // المنتجات
        too_new_to_judge: stocked.length - idle.length, // منتجات لم تبع لكنها أضيفت حديثًا
      }; // نهاية الرد
    }, // نهاية التنفيذ
  }, // نهاية الأداة

  simulate_price: { // ماذا لو تغير السعر
    description: "ماذا لو تغير سعر بيع منتج: ربح الوحدة قبل وبعد، وكم وحدة لازم تباع لنفس الربح. لا يغير السعر الحقيقي.", // متى تستخدم
    parameters: { type: "object", properties: { search: { type: "string", description: "اسم المنتج" }, new_price: { type: "number", description: "السعر الجديد شامل الضريبة" }, change_percent: { type: "number", description: "نسبة التغيير، مثل -10 لتخفيض 10%" } }, required: ["search"] }, // مدخلاتها
    estimate: true, // نتيجتها تقديرية
    run: async (args) => { // التنفيذ
      const percent = typeof args.change_percent === "number" && Number.isFinite(args.change_percent) ? args.change_percent : null; // النسبة
      const fixed = number(args.new_price); // السعر الجديد
      if (percent === null && fixed === null) return { error: "اسأل المستخدم عن السعر الجديد أو نسبة التغيير" }; // لا يوجد تغيير
      const found = await search(text(args.search)); // المنتجات المطابقة
      if (found.length === 0) return { error: "لا يوجد منتج بهذا الاسم" }; // غير موجود
      const sold = await soldSince(new Date(Date.now() - 30 * DAY)); // مبيعات آخر 30 يومًا
      return { // نرجع النتائج
        products: found.slice(0, 10).map((p) => { // حساب كل منتج
          const price = round(fixed ?? Math.max(0, p.price * (1 + percent! / 100))); // السعر بعد التغيير
          const before = withoutVat(p.price - p.cost); // ربح الوحدة الآن
          const after = withoutVat(price - p.cost); // ربح الوحدة بعد التغيير
          const monthly = Math.max(0, sold.get(String(p._id)) ?? 0); // المباع في 30 يومًا
          return { name: label(p), cost: p.cost, old_price: p.price, new_price: price, unit_profit_before: round(before), unit_profit_after: round(after), sold_last_30_days: round(monthly), units_needed_for_same_profit: after > 0 && before > 0 && monthly > 0 ? Math.ceil((monthly * before) / after - 1e-9) : null }; // النتيجة
        }), // نهاية الحساب
        note: "ربح الوحدة محسوب بدون الضريبة. لا أحد يعرف كيف سيتغير عدد المشترين، فالنتيجة تقدير", // توضيح
      }; // نهاية الرد
    }, // نهاية التنفيذ
  }, // نهاية الأداة

  propose_additions: { // تجهيز إضافة تصنيفات ومنتجات
    description: "تجهيز تصنيفات أو منتجات جديدة في بطاقة يراجعها المدير ويؤكدها بنفسه. استدعها مرة واحدة لكل الطلب. اترك السعر أو سعر الشراء أو الكمية إذا لم يذكرها المستخدم، ولا تخمنها، فالمدير يكملها في البطاقة. «بسعر 3» يعني سعر البيع.", // متى تستخدم
    parameters: { // مدخلاتها
      type: "object", // كائن
      properties: { // الحقول
        categories: { type: "array", items: { type: "string" }, description: "تصنيفات جديدة" }, // التصنيفات
        products: { // المنتجات
          type: "array", // قائمة
          items: { // المنتج
            type: "object", // كائن
            properties: { // حقوله
              name: { type: "string" }, specs: { type: "string", description: "المقاس أو اللون أو الحجم" }, category: { type: "string", description: "اسم التصنيف، موجود أو جديد" }, barcode: { type: "string" }, image_url: { type: "string", description: "رابط الصورة إذا كتبه المستخدم" }, // النصوص
              unit: { type: "string", enum: [...UNITS], description: "حبة أو قطعة = piece، علبة أو كرتون = box" }, // الوحدة
              price: { type: "number", description: "سعر البيع شامل الضريبة" }, cost: { type: "number", description: "سعر الشراء شامل الضريبة" }, quantity: { type: "number" }, min_quantity: { type: "number", description: "حد التنبيه" }, // الأرقام
            }, // نهاية الحقول
            required: ["name", "category"], // المطلوب
          }, // نهاية المنتج
        }, // نهاية المنتجات
      }, // نهاية الحقول
    }, // نهاية المدخلات
    run: async (args, draft) => { // التنفيذ
      const [saved, existing] = await Promise.all([categoryModel.find(), productModel.find()]); // الموجود حاليًا
      const findCategory = (name: string) => saved.find((c) => simple(c.name) === simple(name)); // تصنيف موجود بنفس الاسم
      const fresh = new Map<string, string>(); // التصنيفات الجديدة بدون تكرار
      const skipped: string[] = []; // ما لم نضفه
      for (const value of Array.isArray(args.categories) ? args.categories.slice(0, 20) : []) { // المرور على التصنيفات
        const name = text(value, 50); // الاسم
        if (!name) continue; // فارغ
        if (findCategory(name)) skipped.push(`التصنيف «${name}» موجود من قبل`); // لا نكرره
        else fresh.set(simple(name), name); // جديد
      } // نهاية المرور
      const products: Draft["products"] = []; // المنتجات الجاهزة
      for (const value of Array.isArray(args.products) ? args.products.slice(0, 20) : []) { // المرور على المنتجات
        const item = (value ?? {}) as Args; // بيانات المنتج
        const name = text(item.name); // الاسم
        const specs = text(item.specs); // المواصفات
        const wanted = text(item.category, 50); // التصنيف المطلوب
        if (!name || !wanted) { skipped.push("منتج بدون اسم أو تصنيف، اسأل المستخدم عنه"); continue; } // ناقص
        if (existing.some((p) => simple(p.name) === simple(name) && simple(p.specs) === simple(specs))) { skipped.push(`المنتج «${name}» موجود من قبل، وزيادة كميته من صفحة المخزون`); continue; } // مكرر
        const category = findCategory(wanted); // هل التصنيف موجود
        if (!category && !fresh.has(simple(wanted))) fresh.set(simple(wanted), wanted); // تصنيف جديد لهذا المنتج
        products.push({ // تجهيز المنتج
          name, specs, category: category?.name ?? fresh.get(simple(wanted))!, categoryId: category ? String(category._id) : "", barcode: text(item.barcode, 50), // النصوص
          unit: UNITS.includes(item.unit as Unit) ? (item.unit as Unit) : "piece", // الوحدة
          price: number(item.price), cost: number(item.cost), quantity: number(item.quantity), minQuantity: number(item.min_quantity) ?? 0, // الأرقام
          imageUrl: linkOf(item.image_url), // رابط الصورة
        }); // نهاية التجهيز
      } // نهاية المرور
      if (fresh.size === 0 && products.length === 0) return { shown: false, skipped }; // لا يوجد شيء نضيفه
      for (const name of fresh.values()) if (!draft.categories.some((c) => simple(c) === simple(name))) draft.categories.push(name); // إضافة التصنيفات للبطاقة بدون تكرار
      for (const product of products) { // إضافة المنتجات للبطاقة
        const same = draft.products.findIndex((p) => simple(p.name) === simple(product.name) && simple(p.specs) === simple(product.specs)); // هل جهزناه قبل قليل
        if (same >= 0) draft.products[same] = product; // نستبدله بالأحدث
        else draft.products.push(product); // نضيفه
      } // نهاية المرور
      return { shown: true, skipped, missing: products.filter((p) => p.price === null || p.cost === null || p.quantity === null).map((p) => p.name), note: "ظهرت البطاقة للمدير ولم يُحفظ شيء بعد. اطلب منه مراجعتها وإكمال الناقص ثم الضغط على تأكيد" }; // نرجع الحالة
    }, // نهاية التنفيذ
  }, // نهاية الأداة

  propose_changes: { // تجهيز تعديل أو حذف
    description: "تجهيز تعديل أو حذف لمنتجات وتصنيفات موجودة، أو تغيير كميات، في بطاقة يراجعها المدير ويؤكدها بنفسه. ضع كل ما طلبه المستخدم في استدعاء واحد. حدد المنتج برقمه id من find_products، أو باسمه مع مواصفاته. استخدمها فقط إذا طلب المستخدم التغيير بوضوح، وللسؤال «ماذا لو» استخدم simulate_price.", // متى تستخدم
    parameters: { // مدخلاتها
      type: "object", // كائن
      properties: { // الحقول
        edit_products: { // تعديل بيانات منتجات
          type: "array", // قائمة
          items: { // التعديل
            type: "object", // كائن
            properties: { // حقوله، ونرسل ما يتغير فقط
              product: { type: "string", description: "رقم المنتج أو اسمه" }, new_name: { type: "string" }, specs: { type: "string" }, category: { type: "string", description: "اسم تصنيف موجود" }, barcode: { type: "string" }, unit: { type: "string", enum: [...UNITS] }, // النصوص
              price: { type: "number", description: "سعر البيع الجديد" }, price_change_percent: { type: "number", description: "رفع سعر البيع أو خفضه بنسبة، مثل 10 أو -10" }, cost: { type: "number", description: "سعر الشراء الجديد" }, min_quantity: { type: "number", description: "حد التنبيه الجديد" }, // الأرقام
              change_image: { type: "boolean", description: "إذا طلب تغيير الصورة" }, image_url: { type: "string", description: "رابط الصورة إذا كتبه المستخدم" }, // الصورة
            }, // نهاية الحقول
            required: ["product"], // المطلوب
          }, // نهاية التعديل
        }, // نهاية تعديل المنتجات
        stock: { // تغيير الكميات
          type: "array", // قائمة
          items: { // التغيير
            type: "object", // كائن
            properties: { product: { type: "string", description: "رقم المنتج أو اسمه" }, mode: { type: "string", enum: ["add", "subtract", "set"], description: "add بضاعة وصلت، subtract نقص مثل التلف، set الكمية تصبح هذا الرقم" }, quantity: { type: "number" }, reason: { type: "string", description: "السبب إذا ذكره المستخدم" } }, // حقوله
            required: ["product", "mode", "quantity"], // المطلوب
          }, // نهاية التغيير
        }, // نهاية الكميات
        rename_categories: { type: "array", items: { type: "object", properties: { category: { type: "string" }, new_name: { type: "string" } }, required: ["category", "new_name"] } }, // تغيير أسماء تصنيفات
        delete_products: { type: "array", items: { type: "string" }, description: "أرقام المنتجات المطلوب حذفها أو أسماؤها" }, // حذف منتجات
        delete_categories: { type: "array", items: { type: "string" }, description: "أسماء التصنيفات المطلوب حذفها" }, // حذف تصنيفات
      }, // نهاية الحقول
    }, // نهاية المدخلات
    run: async (args, draft) => { // التنفيذ
      const [products, categories] = await Promise.all([search(""), categoryModel.find()]); // الموجود حاليًا
      const skipped: string[] = []; // ما لم نجهزه وسببه
      const changes: Change[] = []; // التغييرات الجاهزة
      const findCategory = (value: unknown) => categories.find((c) => simple(c.name) === simple(text(value, 50))); // البحث عن تصنيف
      const pick = (value: unknown) => { // تحديد المنتج، وتسجيل السبب إذا لم يتضح
        const found = findOne(products, value); // البحث
        if (typeof found !== "string") return found; // وجدناه
        skipped.push(found); // نخبر المستخدم
        return null; // لا يوجد
      }; // نهاية الدالة
      const add = (kind: Change["kind"], id: unknown, name: string, more: Partial<Change> = {}) => // إضافة تغيير
        changes.push({ kind, id: String(id), name, lines: [], values: {}, expected: {}, askImage: false, imageUrl: "", ...more }); // مع القيم الافتراضية

      for (const item of listOf(args.rename_categories)) { // تغيير أسماء التصنيفات
        const category = findCategory(item.category); // التصنيف
        const name = text(item.new_name, 50); // الاسم الجديد
        if (!category || !name) { skipped.push(`لا يوجد تصنيف باسم «${text(item.category, 50)}»`); continue; } // غير موجود
        if (category.name === name || categories.some((c) => c !== category && c.name === name)) { skipped.push(`الاسم «${name}» مستخدم من قبل`); continue; } // مكرر
        add("rename_category", category._id, category.name, { lines: [{ label: "اسم التصنيف", before: category.name, after: name }], values: { name }, expected: { name: category.name } }); // جاهز
      } // نهاية المرور

      for (const item of listOf(args.edit_products)) { // تعديل المنتجات
        const p = pick(item.product); // المنتج
        if (!p) continue; // غير واضح
        const change: Pick<Change, "lines" | "values" | "expected"> = { lines: [], values: {}, expected: {} }; // ما سيتغير
        const set = (field: string, title: string, before: string | number, after: string | number | null, show = (value: string | number) => String(value) || "فارغ") => { // إضافة حقل إذا تغير
          if (after === null || after === before) return; // لا يوجد تغيير
          change.lines.push({ label: title, before: show(before), after: show(after) }); // للعرض
          change.values[field] = after; // القيمة الجديدة
          change.expected[field] = before; // القيمة الحالية
        }; // نهاية الدالة
        const given = (field: string) => (typeof item[field] === "string" ? text(item[field]) : null); // نص أرسل، أو null
        const percent = typeof item.price_change_percent === "number" && Number.isFinite(item.price_change_percent) ? item.price_change_percent : null; // نسبة تغيير السعر
        const riyal = (value: string | number) => `${Number(value).toFixed(2)} ريال`; // عرض المبلغ
        set("name", "الاسم", p.name, given("new_name") || null); // الاسم لا يكون فارغًا
        set("specs", "المواصفات", p.specs, given("specs")); // المواصفات
        set("barcode", "الباركود", p.barcode ?? "", given("barcode")); // الباركود
        set("unit", "وحدة البيع", p.unit, UNITS.includes(item.unit as Unit) ? (item.unit as Unit) : null, (value) => UNIT_NAMES[value as Unit]); // الوحدة
        const price = number(item.price) ?? (percent === null ? null : Math.max(0, p.price * (1 + percent / 100))); // السعر الجديد، رقم أو نسبة
        const cost = number(item.cost); // سعر الشراء الجديد
        set("price", "سعر البيع", p.price, price === null ? null : round(price), riyal); // سعر البيع
        set("cost", "سعر الشراء", p.cost, cost === null ? null : round(cost), riyal); // سعر الشراء
        set("minQuantity", "حد التنبيه", p.minQuantity, number(item.min_quantity)); // حد التنبيه
        if (given("category")) { // إذا طلب تصنيفًا آخر
          const category = findCategory(item.category); // التصنيف
          if (category) set("categoryId", "التصنيف", String((p.category as unknown as ICategory | null)?._id ?? ""), String(category._id), (value) => categories.find((c) => String(c._id) === value)?.name ?? "بدون"); // نقله إليه
          else skipped.push(`التصنيف «${given("category")}» غير موجود، ويجب إضافته أولًا`); // غير موجود
        } // نهاية التصنيف
        const imageUrl = linkOf(item.image_url); // رابط الصورة
        const askImage = item.change_image === true || imageUrl !== ""; // هل تتغير الصورة
        if (change.lines.length === 0 && !askImage) { skipped.push(`لا يوجد تغيير في «${label(p)}»`); continue; } // نفس القيم الحالية
        add("edit_product", p._id, label(p), { ...change, askImage, imageUrl }); // جاهز
      } // نهاية المرور

      for (const item of listOf(args.stock)) { // تغيير الكميات
        const p = pick(item.product); // المنتج
        const amount = number(item.quantity); // الكمية
        if (!p) continue; // غير واضح
        const after = amount === null ? null : Math.round((item.mode === "add" ? p.quantity + amount : item.mode === "subtract" ? p.quantity - amount : amount) * 1000) / 1000; // الكمية بعد التغيير
        if (after === null || after < 0 || !["add", "subtract", "set"].includes(String(item.mode))) { skipped.push(`كمية «${label(p)}» غير صحيحة، والمتوفر الآن ${p.quantity}`); continue; } // رقم غير مقبول
        if ((p.unit === "piece" || p.unit === "box") && !Number.isInteger(after)) { skipped.push(`كمية «${label(p)}» يجب أن تكون بدون كسور`); continue; } // كسر غير مسموح
        if (after === p.quantity) { skipped.push(`كمية «${label(p)}» هي نفسها ${after}`); continue; } // لا يوجد تغيير
        const unit = UNIT_NAMES[p.unit]; // اسم الوحدة
        const reason = text(item.reason, 200) || "عن طريق المساعد"; // السبب في سجل الحركات
        if (item.mode === "add") add("add_stock", p._id, label(p), { lines: [{ label: `إضافة ${amount} ${unit}، والكمية`, before: String(p.quantity), after: String(after) }], values: { quantity: amount!, reason } }); // بضاعة وصلت، وتجمع على الموجود وقت التأكيد
        else add("correct_stock", p._id, label(p), { lines: [{ label: `الكمية (${unit})`, before: String(p.quantity), after: String(after) }], values: { quantity: after, reason }, expected: { quantity: p.quantity } }); // تصحيح
      } // نهاية المرور

      for (const item of listOf(args.delete_products)) { // حذف المنتجات
        const p = pick(item.value); // المنتج
        if (p) add("delete_product", p._id, label(p), { lines: p.quantity > 0 ? [{ label: "متوفر منه الآن", before: "", after: `${p.quantity} ${UNIT_NAMES[p.unit]}` }] : [] }); // جاهز، مع تنبيه بالكمية
      } // نهاية المرور
      const deleted = new Set([...draft.changes, ...changes].filter((c) => c.kind === "delete_product").map((c) => c.id)); // المنتجات التي ستحذف
      for (const item of listOf(args.delete_categories)) { // حذف التصنيفات
        const category = findCategory(item.value); // التصنيف
        if (!category) { skipped.push(`لا يوجد تصنيف باسم «${text(item.value, 50)}»`); continue; } // غير موجود
        const inside = products.filter((p) => String((p.category as unknown as ICategory | null)?._id) === String(category._id) && !deleted.has(String(p._id))).length; // منتجات ستبقى فيه
        if (inside > 0) skipped.push(`لا يمكن حذف التصنيف «${category.name}» لأن فيه ${inside} منتج، ويجب نقلها أو حذفها أولًا`); // فيه منتجات
        else add("delete_category", category._id, category.name); // جاهز
      } // نهاية المرور

      if (changes.length === 0) return { shown: false, skipped }; // لا يوجد شيء ننفذه
      for (const change of changes) { // إضافتها للبطاقة
        const same = draft.changes.findIndex((c) => c.kind === change.kind && c.id === change.id); // هل جهزناه قبل قليل
        const old = draft.changes[same]; // النسخة السابقة
        if (old && change.kind === "edit_product") { // تعديلان لنفس المنتج نجمعهما
          const labels = change.lines.map((line) => line.label); // الحقول الأحدث
          draft.changes[same] = { ...change, lines: [...old.lines.filter((line) => !labels.includes(line.label)), ...change.lines], values: { ...old.values, ...change.values }, expected: { ...old.expected, ...change.expected }, askImage: old.askImage || change.askImage, imageUrl: change.imageUrl || old.imageUrl }; // جمع الحقول
        } else if (old) draft.changes[same] = change; // نستبدله بالأحدث
        else draft.changes.push(change); // نضيفه
      } // نهاية المرور
      return { shown: true, skipped, prepared: changes.map(({ kind, name, lines }) => ({ kind, name, lines })), note: "ظهرت البطاقة للمدير ولم يتغير شيء بعد. اطلب منه مراجعتها ثم الضغط على تأكيد" }; // نرجع الحالة
    }, // نهاية التنفيذ
  }, // نهاية الأداة
}; // نهاية الأدوات

export const todayText = () => dayOf(new Date()); // تاريخ اليوم بتوقيت السعودية
