import dns from "node:dns"; // لمعرفة عنوان الموقع
import http from "node:http"; // للروابط العادية
import https from "node:https"; // للروابط الآمنة
import net from "node:net"; // لفحص العناوين

const MAX_SIZE = 8 * 1024 * 1024; // أكبر حجم: 8 ميجا
const MAX_TIME = 10_000; // أطول انتظار: 10 ثوان
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]; // الصيغ المقبولة

const privateNetworks = new net.BlockList(); // عناوين الشبكة الداخلية، نمنعها حتى لا يستخدم الرابط للوصول إلى أجهزة خلف السيرفر
for (const [address, size] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3]] as const) privateNetworks.addSubnet(address, size, "ipv4"); // عناوين IPv4

const isPublic = (address: string): boolean => { // هل العنوان على الإنترنت العام
  if (net.isIPv4(address)) return !privateNetworks.check(address, "ipv4"); // عنوان قديم
  return /^[23][0-9a-f]{3}:/i.test(address) && !/^2002:|^2001:0?:|^2001::/i.test(address); // العناوين العامة في IPv6 تبدأ بـ 2 أو 3، ونستبعد العناوين المحولة
}; // نهاية الدالة

const safeLookup: net.LookupFunction = (host, options, done) => { // البحث عن عنوان الموقع مع رفض الداخلي وقت الاتصال نفسه
  dns.lookup(host, { ...options, all: true }, (error, list) => { // كل عناوين الموقع
    if (error) return done(error, "", 0); // الموقع غير موجود
    if (list.length === 0 || !list.every(({ address }) => isPublic(address))) return done(new Error("private address"), "", 0); // عنوان داخلي
    if (options.all) return done(null, list); // القائمة كاملة
    done(null, list[0]!.address, list[0]!.family); // أول عنوان
  }); // نهاية البحث
}; // نهاية الدالة

const download = (link: string, redirects = 3): Promise<{ type: string; content: Buffer }> => new Promise((resolve, reject) => { // تنزيل الصورة
  const url = new URL(link); // فحص شكل الرابط
  const host = url.hostname.replace(/^\[|\]$/g, ""); // اسم الموقع
  if ((url.protocol !== "https:" && url.protocol !== "http:") || (net.isIP(host) && !isPublic(host))) return reject(new Error("bad link")); // رابط غير مقبول
  const request = (url.protocol === "https:" ? https : http).get(url, { lookup: safeLookup, signal: AbortSignal.timeout(MAX_TIME), headers: { Accept: "image/*", "User-Agent": "Mozilla/5.0 SmartStock" } }, (response) => { // طلب الصورة
    const { statusCode = 0, headers } = response; // حالة الرد
    if (statusCode >= 300 && statusCode < 400 && headers.location && redirects > 0) { // الموقع حولنا إلى رابط آخر
      response.destroy(); // نترك هذا الرد
      return resolve(Promise.resolve().then(() => download(new URL(headers.location!, url).href, redirects - 1))); // نفحص الرابط الجديد بنفس الطريقة
    } // نهاية الشرط
    const type = (headers["content-type"] ?? "").split(";")[0]!.trim().toLowerCase(); // نوع الملف
    if (statusCode !== 200 || !TYPES.includes(type)) { response.destroy(); return reject(new Error(`not an image: ${statusCode} ${type}`)); } // ليس صورة
    const parts: Buffer[] = []; // أجزاء الصورة
    let size = 0; // الحجم حتى الآن
    response.on("data", (part: Buffer) => { // وصول جزء
      size += part.length; // تحديث الحجم
      if (size > MAX_SIZE) response.destroy(new Error("too large")); // حجم كبير، نوقف التنزيل
      else parts.push(part); // حفظ الجزء
    }); // نهاية الجزء
    response.on("end", () => resolve({ type, content: Buffer.concat(parts) })); // اكتمل التنزيل
    response.on("error", reject); // انقطع التنزيل
  }); // نهاية الطلب
  request.on("error", reject); // تعذر الاتصال
}); // نهاية الدالة

export const getImageFromLink = async (link: unknown) => { // تنزيل صورة من رابط، والواجهة تصغرها قبل الحفظ
  if (typeof link !== "string" || !link.trim() || link.length > 2000) return { statusCode: 400, data: "اكتب رابط الصورة" }; // رابط ناقص
  try { // نحاول التنزيل
    const { type, content } = await download(link.trim()); // الصورة
    return { statusCode: 200, data: `data:${type};base64,${content.toString("base64")}` }; // نرجعها كنص
  } catch (err) { // إذا صار خطأ
    console.log(`image link: ${(err as Error).message}`); // نطبع السبب في التيرمنال
    return { statusCode: 400, data: "تعذر جلب الصورة. تأكد أن الرابط للصورة نفسها وليس لصفحة الموقع" }; // رسالة واضحة
  } // نهاية المحاولة
}; // نهاية الدالة
