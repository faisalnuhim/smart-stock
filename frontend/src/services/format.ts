const quantity = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }); // أرقام مفصولة بالفواصل
const money = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); // خانتان بعد الفاصلة دائمًا

export const formatQuantity = (value: number) => quantity.format(value); // عرض الكمية
export const formatMoney = (value: number) => money.format(value); // عرض السعر
