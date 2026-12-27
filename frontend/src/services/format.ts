const quantity = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }); // أرقام مفصولة بالفواصل
const money = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); // خانتان بعد الفاصلة دائمًا

export const formatQuantity = (value: number) => quantity.format(value); // عرض الكمية
export const formatMoney = (value: number) => money.format(value); // عرض السعر

const date = new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", { dateStyle: "medium", timeStyle: "short" }); // تاريخ ميلادي بالعربي
export const formatDate = (value: string) => date.format(new Date(value)); // عرض التاريخ والوقت
export const roundMoney = (value: number) => Math.round(value * 100 + 1e-6) / 100; // تقريب المبلغ إلى هللتين، بنفس طريقة السيرفر
