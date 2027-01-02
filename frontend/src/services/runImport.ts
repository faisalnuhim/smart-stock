import { apiRequest } from "./api"; // دالة الطلبات
import { shrinkImage } from "./image"; // تصغير الصورة
import type { ImportRow } from "./excel"; // نوع السطر

const BATCH = 25; // عدد المنتجات في كل دفعة
const IMAGES_AT_ONCE = 3; // عدد الصور في نفس الوقت

export interface RowResult { // نتيجة منتج
  status: "added" | "exists" | "error"; // أضيف، أو موجود، أو فيه خطأ
  id: string; // رقمه
  message: string; // سبب الخطأ
} // نهاية الواجهة

export interface ImportState { // ما تم حتى الآن، ونكمل منه إذا انقطع الاتصال
  results: Map<number, RowResult>; // نتيجة كل سطر
  images: Map<number, string>; // نتيجة كل صورة: نص فارغ يعني نجحت، أو سبب الفشل
} // نهاية الواجهة

interface RunOptions { // ما يحتاجه الاستيراد
  rows: ImportRow[]; // المنتجات الجاهزة، وتصنيفاتها بعد المراجعة
  files: Map<number, File>; // صور الجهاز
  state: ImportState; // ما تم
  token: string | null; // التوكن
  stopped: () => boolean; // هل ضغط المدير إيقاف
  onProgress: () => void; // تحديث الشاشة
} // نهاية الواجهة

const loadImage = async (row: ImportRow, file: File | undefined, token: string | null) => { // تجهيز صورة منتج
  if (file) return shrinkImage(file); // من الجهاز
  const data = await apiRequest<string>("/product/image-link", token, "POST", { link: row.imageUrl }); // السيرفر ينزلها من الرابط
  return shrinkImage(await (await fetch(data)).blob()); // تصغيرها
}; // نهاية الدالة

export const runImport = async ({ rows, files, state, token, stopped, onProgress }: RunOptions) => { // إضافة المنتجات ثم صورها
  const waiting = rows.filter((row) => !state.results.has(row.line)); // ما لم يرسل بعد
  for (let i = 0; i < waiting.length && !stopped(); i += BATCH) { // دفعة بعد دفعة
    const batch = waiting.slice(i, i + BATCH); // الدفعة
    const body = batch.map(({ name, specs, category, price, cost, quantity, minQuantity, unit, barcode }) => ({ name, specs, category, price, cost, quantity, minQuantity, unit, barcode })); // بياناتها
    const results = await apiRequest<RowResult[]>("/product/import", token, "POST", { rows: body }); // إضافتها
    batch.forEach((row, index) => state.results.set(row.line, results[index])); // حفظ النتائج
    onProgress(); // تحديث الشاشة
  } // نهاية الدفعات

  const queue = rows.filter((row) => state.results.get(row.line)?.status === "added" && !state.images.has(row.line) && (files.has(row.line) || row.imageUrl)); // منتجات أضيفت ولها صور
  const worker = async () => { // عامل يأخذ صورة بعد صورة
    for (let row = queue.shift(); row && !stopped(); row = queue.shift()) { // حتى تنتهي الصور
      try { // نحاول حفظها
        const image = await loadImage(row, files.get(row.line), token); // تجهيز الصورة
        await apiRequest(`/product/${state.results.get(row.line)!.id}/image`, token, "PUT", { image }); // حفظها
        state.images.set(row.line, ""); // نجحت
      } catch (err) { // إذا فشلت لا نوقف الباقي
        state.images.set(row.line, (err as Error).message); // نسجل السبب
      } // نهاية المحاولة
      onProgress(); // تحديث الشاشة
    } // نهاية الصور
  }; // نهاية العامل
  await Promise.all(Array.from({ length: IMAGES_AT_ONCE }, worker)); // ثلاثة عمال معًا
}; // نهاية الدالة
