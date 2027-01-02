import { roundMoney } from "./format"; // تقريب المبالغ
import { simple } from "./text"; // توحيد الكتابة
import type { Category, Product, Unit } from "../types"; // الأنواع المشتركة

export type Cell = string | number | boolean | Date | null; // خلية في إكسل
export interface Sheet { // ورقة في الملف
  name: string; // اسمها
  rows: Cell[][]; // أسطرها
} // نهاية الواجهة

export const FIELDS = { // الأعمدة التي يعرفها الموقع، وأسماؤها المشهورة عند المحلات
  name: { label: "اسم المنتج", names: ["الاسم", "اسم المنتج", "المنتج", "اسم الصنف", "الصنف", "اسم السلعة", "السلعة", "البيان", "name", "product", "product name", "item", "item name", "title"] }, // مطلوب
  category: { label: "التصنيف", names: ["التصنيف", "الفئة", "القسم", "المجموعة", "النوع", "اسم التصنيف", "category", "group", "department", "type"] }, // مطلوب
  price: { label: "سعر البيع", names: ["سعر البيع", "سعر بيع", "البيع", "السعر", "سعر المستهلك", "سعر القطاعي", "price", "sale price", "sales price", "selling price", "retail price", "unit price"] }, // مطلوب
  cost: { label: "سعر الشراء", names: ["سعر الشراء", "سعر شراء", "الشراء", "التكلفة", "سعر التكلفة", "الكلفة", "سعر الجملة", "cost", "cost price", "purchase price", "buying price", "unit cost"] }, // يفضل وجوده
  quantity: { label: "الكمية", names: ["الكمية", "الكميه المتوفرة", "المتوفر", "الرصيد", "المخزون", "العدد", "quantity", "qty", "stock", "on hand", "balance"] }, // اختياري
  specs: { label: "المواصفات", names: ["المواصفات", "الوصف", "المقاس", "اللون", "الحجم", "الموديل", "specs", "description", "size", "color", "model", "variant"] }, // اختياري
  unit: { label: "وحدة البيع", names: ["وحدة البيع", "الوحدة", "unit", "uom"] }, // اختياري
  minQuantity: { label: "حد التنبيه", names: ["حد التنبيه", "الحد الأدنى", "حد الطلب", "أقل كمية", "min", "minimum", "min quantity", "reorder level", "min stock"] }, // اختياري
  barcode: { label: "الباركود", names: ["الباركود", "باركود", "رقم الباركود", "barcode", "ean", "upc", "gtin"] }, // اختياري
  imageUrl: { label: "رابط الصورة", names: ["رابط الصورة", "الصورة", "صورة المنتج", "رابط", "image", "image url", "image link", "photo", "picture"] }, // اختياري
  imageName: { label: "اسم ملف الصورة", names: ["اسم ملف الصورة", "اسم الصورة", "رقم الصورة", "ملف الصورة", "image name", "image file"] }, // اختياري
}; // نهاية الأعمدة
export type Field = keyof typeof FIELDS; // اسم العمود عندنا
export type Columns = Partial<Record<Field, number>>; // رقم كل عمود في الملف
export const FIELD_KEYS = Object.keys(FIELDS) as Field[]; // كل الأعمدة بالترتيب

export interface ImportRow { // منتج من الملف بعد قراءته
  line: number; // رقم السطر في إكسل
  name: string; // الاسم
  specs: string; // المواصفات
  category: string; // التصنيف كما كتب
  price: number; // سعر البيع
  cost: number; // سعر الشراء
  quantity: number; // الكمية
  minQuantity: number; // حد التنبيه
  unit: Unit; // وحدة البيع
  barcode: string; // الباركود
  imageUrl: string; // رابط الصورة
  imageName: string; // اسم ملف الصورة
  exists: boolean; // هل هو موجود في الموقع
  problem: string; // الخطأ إن وجد
} // نهاية الواجهة

const UNITS: Record<Unit, string[]> = { // الكلمات التي يكتبها الناس لكل وحدة
  piece: ["قطعه", "حبه", "حبات", "قطع", "وحده", "عدد", "piece", "pieces", "pcs", "pc", "ea", "each", "unit"], // قطعة
  box: ["علبه", "علب", "كرتون", "كراتين", "صندوق", "باكت", "box", "carton", "pack", "packet"], // علبة
  kg: ["كيلو", "كجم", "كغ", "كيلوجرام", "كيلوغرام", "kg", "kilo", "kilogram"], // كيلو
  meter: ["متر", "امتار", "م", "m", "meter", "metre", "meters"], // متر
}; // نهاية الوحدات

const header = (value: Cell) => simple(String(value ?? "").replace(/\(.*?\)/g, " ").replace(/[:*_./\\-]+/g, " ").trim()); // عنوان عمود بدون أقواس ورموز
const textOf = (value: Cell | undefined) => (value instanceof Date ? value.toISOString().slice(0, 10) : String(value ?? "")).replace(/\s+/g, " ").trim(); // الخلية كنص

const numberOf = (value: Cell | undefined): number | null => { // الخلية كرقم، أو null إذا لم تكن رقمًا
  if (typeof value === "number") return value; // رقم جاهز
  const clean = textOf(value).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/٫/g, ".").replace(/[,٬\s]/g, "").replace(/(ريال|ر\.?س\.?|sar|sr)/gi, ""); // الأرقام العربية والفواصل واسم العملة
  return /^-?\d+(\.\d+)?$/.test(clean) ? Number(clean) : null; // رقم سليم فقط
}; // نهاية الدالة

export const findColumns = (row: Cell[]): Columns => { // التعرف على الأعمدة من عناوينها
  const titles = row.map(header); // العناوين الموحدة
  const columns: Columns = {}; // النتيجة
  const used = new Set<number>(); // أعمدة أخذناها
  for (const exact of [true, false]) { // التطابق التام أولًا، ثم العنوان الذي يبدأ باسم معروف
    for (const field of FIELD_KEYS) { // المرور على أعمدتنا
      if (columns[field] !== undefined) continue; // وجدناه
      for (const name of FIELDS[field].names.map(header)) { // المرور على أسمائه المشهورة بالترتيب
        const index = titles.findIndex((title, i) => !used.has(i) && title !== "" && (exact ? title === name : name.includes(" ") && title.startsWith(`${name} `))); // العمود المطابق
        if (index < 0) continue; // غير موجود
        columns[field] = index; // حفظه
        used.add(index); // حتى لا يستخدم مرتين
        break; // ننتقل للعمود التالي
      } // نهاية الأسماء
    } // نهاية الأعمدة
  } // نهاية المرور
  return columns; // نرجع النتيجة
}; // نهاية الدالة

export const findHeader = (rows: Cell[][]) => { // البحث عن سطر العناوين، فبعض الملفات تبدأ باسم المحل
  let best = { index: rows.findIndex((row) => row.some((cell) => cell !== null)), count: 1 }; // أول سطر مكتوب
  rows.slice(0, 15).forEach((row, index) => { // أول 15 سطرًا
    const count = Object.keys(findColumns(row)).length; // عدد العناوين المعروفة
    if (count > best.count) best = { index, count }; // الأفضل
  }); // نهاية المرور
  return Math.max(best.index, 0); // رقم السطر
}; // نهاية الدالة

export const readWorkbook = async (file: File): Promise<Sheet[]> => { // قراءة ملف إكسل داخل المتصفح
  if (!/\.xlsx$/i.test(file.name)) throw new Error("الملف يجب أن يكون بصيغة xlsx. افتحه في إكسل واحفظه باسم Excel Workbook"); // صيغة قديمة أو مختلفة
  if (file.size > 10 * 1024 * 1024) throw new Error("حجم الملف أكبر من 10 ميجا. احذف الصور الملصوقة داخله وحاول مرة ثانية"); // ملف كبير
  const { default: readExcel } = await import("read-excel-file/browser"); // المكتبة تحمل عند الحاجة فقط
  const sheets = await readExcel(file).catch(() => { throw new Error("تعذرت قراءة الملف. افتحه في إكسل واحفظه من جديد"); }); // ملف تالف أو محمي
  const filled = sheets.map(({ sheet, data }) => ({ name: sheet, rows: data as Cell[][] })).filter(({ name, rows }) => !["مثال", "شرح"].includes(name) && rows.length > 1); // الأوراق التي فيها بيانات، وورقة المثال في ملفنا نتجاهلها
  if (filled.length === 0) throw new Error("لا توجد منتجات في الملف"); // ملف فارغ
  return filled; // نرجع الأوراق
}; // نهاية الدالة

interface ReadOptions { // إعدادات القراءة
  columns: Columns; // مكان كل عمود
  headerIndex: number; // سطر العناوين
  fallbackCategory: string; // تصنيف كل المنتجات إذا لا يوجد عمود تصنيف
  addVat: boolean; // هل الأسعار بدون ضريبة
  products: Product[]; // منتجات الموقع
} // نهاية الواجهة

const same = (name: string, specs: string) => `${name.toLowerCase()}|${specs.toLowerCase()}`; // مفتاح المنتج: الاسم مع المواصفات

export const readRows = (sheet: Sheet, { columns, headerIndex, fallbackCategory, addVat, products }: ReadOptions): ImportRow[] => { // تحويل الأسطر إلى منتجات مع فحصها
  const known = new Set(products.map((p) => same(p.name, p.specs))); // منتجات الموقع
  const barcodes = new Map(products.filter((p) => p.barcode).map((p) => [p.barcode, `منتج «${p.name}»`])); // الباركودات المستخدمة
  const seen = new Map<string, number>(); // منتجات الملف وأسطرها
  const result: ImportRow[] = []; // النتيجة
  sheet.rows.forEach((cells, index) => { // المرور على الأسطر
    if (index <= headerIndex) return; // العناوين وما قبلها
    const cell = (field: Field) => (columns[field] === undefined ? null : cells[columns[field]!] ?? null); // خلية عمود
    if (FIELD_KEYS.every((field) => textOf(cell(field)) === "")) return; // سطر فارغ
    const line = index + 1; // رقم السطر في إكسل
    const problems: string[] = []; // أخطاء السطر
    const amount = (field: Field, required: boolean) => { // قراءة رقم
      if (columns[field] === undefined) return 0; // العمود غير موجود
      if (textOf(cell(field)) === "") { if (required) problems.push(`${FIELDS[field].label} فارغ`); return 0; } // خلية فارغة
      const value = numberOf(cell(field)); // الرقم
      if (value === null || value < 0 || value > 10_000_000) { problems.push(`${FIELDS[field].label} غير صحيح: ${textOf(cell(field)).slice(0, 20)}`); return 0; } // ليس رقمًا مقبولًا
      return value; // سليم
    }; // نهاية الدالة
    const money = (value: number) => roundMoney(addVat ? value * 1.15 : value); // إضافة الضريبة إذا طلب المدير

    const name = textOf(cell("name")); // الاسم
    const specs = textOf(cell("specs")); // المواصفات
    const category = textOf(cell("category")) || fallbackCategory.trim(); // التصنيف
    const unitText = simple(textOf(cell("unit"))); // الوحدة كما كتبت
    const unit = unitText === "" ? "piece" : (Object.keys(UNITS) as Unit[]).find((key) => UNITS[key].includes(unitText)); // الوحدة عندنا، والفارغ قطعة
    const barcode = textOf(cell("barcode")); // الباركود
    const price = money(amount("price", true)); // سعر البيع
    const cost = money(amount("cost", true)); // سعر الشراء
    const quantity = Math.round(amount("quantity", false) * 1000) / 1000; // الكمية
    const minQuantity = Math.round(amount("minQuantity", false) * 1000) / 1000; // حد التنبيه

    if (!name) problems.push("الاسم فارغ"); // مطلوب
    if (!category) problems.push("التصنيف فارغ"); // مطلوب
    if (name.length > 100 || specs.length > 100) problems.push("الاسم أو المواصفات أطول من 100 حرف"); // نص طويل
    if (category.length > 50) problems.push("التصنيف أطول من 50 حرفًا"); // نص طويل
    if (!unit) problems.push(`وحدة غير معروفة: ${textOf(cell("unit")).slice(0, 20)}`); // ليست من وحداتنا
    if ((unit === "piece" || unit === "box") && !(Number.isInteger(quantity) && Number.isInteger(minQuantity))) problems.push("الكمية فيها كسور، والقطعة والعلبة بدون كسور"); // كسر غير مسموح
    if (/^\d(\.\d+)?e\+\d+$/i.test(barcode)) problems.push("الباركود ناقص الأرقام. اجعل العمود نصًا في إكسل واكتبه من جديد"); // إكسل اختصر الرقم
    if (barcode.length > 50) problems.push("الباركود أطول من 50 خانة"); // طويل

    const key = same(name, specs); // مفتاح المنتج
    const exists = name !== "" && known.has(key); // موجود في الموقع
    if (!exists && name) { // فحص التكرار
      if (seen.has(key)) problems.push(`مكرر مع السطر ${seen.get(key)}`); // نفس المنتج مرتين
      else if (barcode && barcodes.has(barcode)) problems.push(`الباركود مستخدم في ${barcodes.get(barcode)}`); // نفس الباركود
      if (!seen.has(key)) seen.set(key, line); // تذكر المنتج
      if (barcode && !barcodes.has(barcode)) barcodes.set(barcode, `السطر ${line}`); // تذكر الباركود
    } // نهاية الفحص
    result.push({ line, name, specs, category, price, cost, quantity, minQuantity, unit: unit ?? "piece", barcode, imageUrl: textOf(cell("imageUrl")), imageName: textOf(cell("imageName")), exists, problem: exists ? "" : problems.join("، ") }); // إضافة السطر
  }); // نهاية المرور
  return result; // نرجع المنتجات
}; // نهاية الدالة

const fileKey = (name: string) => name.trim().toLowerCase().replace(/\.(jpe?g|png|webp|gif|avif|bmp|heic)$/i, ""); // اسم الصورة بدون نوعها

export const matchImages = (files: File[], rows: ImportRow[]) => { // ربط صور الجهاز بالمنتجات من أسمائها
  const byName = new Map(files.map((file) => [fileKey(file.name), file])); // الصور حسب الاسم
  const images = new Map<number, File>(); // رقم السطر وصورته
  const used = new Set<File>(); // صور وجدنا منتجها
  for (const row of rows) { // المرور على المنتجات
    const names = [row.imageName, row.barcode, row.specs ? `${row.name} ${row.specs}` : "", row.name].filter(Boolean).map(fileKey); // الأسماء الممكنة بالأولوية
    const file = names.map((name) => byName.get(name)).find(Boolean); // أول صورة مطابقة
    if (file) { images.set(row.line, file); used.add(file); } // ربطها
  } // نهاية المرور
  return { images, unused: files.filter((file) => !used.has(file)) }; // الصور المربوطة وغير المربوطة
}; // نهاية الدالة

export const categoryKey = simple; // اسم التصنيف الموحد
export const findCategory = (categories: Category[], name: string) => categories.find((c) => simple(c.name) === simple(name)); // تصنيف موجود بنفس الاسم
