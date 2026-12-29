const MAX_SIDE = 400; // أكبر ضلع للصورة بالبكسل

export const shrinkImage = async (file: Blob): Promise<string> => { // تصغير الصورة قبل إرسالها
  const bitmap = await createImageBitmap(file).catch(() => { // قراءة الصورة
    throw new Error("تعذر قراءة الصورة، جرب صورة بصيغة JPG أو PNG"); // إذا الملف ليس صورة
  }); // نهاية القراءة
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height)); // نسبة التصغير
  const canvas = document.createElement("canvas"); // لوحة رسم مؤقتة
  canvas.width = Math.max(1, Math.round(bitmap.width * scale)); // العرض الجديد
  canvas.height = Math.max(1, Math.round(bitmap.height * scale)); // الارتفاع الجديد
  const context = canvas.getContext("2d")!; // أداة الرسم
  context.fillStyle = "white"; // خلفية بيضاء للصور الشفافة
  context.fillRect(0, 0, canvas.width, canvas.height); // رسم الخلفية
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height); // رسم الصورة مصغرة
  return canvas.toDataURL("image/jpeg", 0.8); // تحويلها إلى نص
}; // نهاية الدالة
