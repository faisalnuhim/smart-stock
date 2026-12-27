const quantity = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }); // أرقام مفصولة بالفواصل
const money = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); // خانتان بعد الفاصلة دائمًا

export const formatQuantity = (value: number) => quantity.format(value); // عرض الكمية
export const formatMoney = (value: number) => (value < 0 ? "\u200e" : "") + money.format(value); // عرض السعر، والرمز الخفي يثبت إشارة السالب في مكانها

const date = new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", { dateStyle: "medium", timeStyle: "short" }); // تاريخ ميلادي بالعربي
export const formatDate = (value: string) => date.format(new Date(value)); // عرض التاريخ والوقت
export const roundMoney = (value: number) => Math.round(value * 100 + 1e-6) / 100; // تقريب المبلغ إلى هللتين، بنفس طريقة السيرفر

const day = new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }); // يوم كامل
const shortDay = new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", { day: "numeric", month: "short", timeZone: "UTC" }); // يوم مختصر
const month = new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", { month: "short", year: "numeric", timeZone: "UTC" }); // شهر
export const formatDay = (value: string) => day.format(new Date(value)); // عرض يوم مثل 28 ديسمبر 2026
export const formatPeriod = (value: string, monthly: boolean) => (monthly ? month : shortDay).format(new Date(value)); // عرض يوم أو شهر في التقرير
