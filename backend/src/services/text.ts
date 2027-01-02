export const simple = (value: string) => value.toLowerCase().replace(/[\u064B-\u0652]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي") // توحيد الحروف المتشابهة
  .split(/\s+/).map((word) => word.replace(/^ال(?=..)/, "")).join(" ").trim(); // وحذف «ال» حتى نجد «العصيرات» و«عصيرات»
