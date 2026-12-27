import mongoose from "mongoose"; // لفحص الرقم المعرف
import { categoryModel, type ICategory } from "../models/categoryModel.js"; // نموذج التصنيف
import { productModel } from "../models/productModel.js"; // نموذج المنتج
import { notify } from "./live.js"; // التحديث المباشر

const MAX_NAME = 50; // أقصى طول لاسم التصنيف

const publicCategory = (category: ICategory) => ({ // البيانات التي نرسلها للواجهة
  id: String(category._id), // الرقم المعرف
  name: category.name, // الاسم
}); // نهاية الدالة

const checkName = async (name: unknown, currentId?: string) => { // فحص الاسم قبل الحفظ، يرجع رسالة الخطأ أو نصًا فارغًا
  if (typeof name !== "string" || !name.trim()) return "اسم التصنيف مطلوب"; // الاسم ناقص
  if (name.trim().length > MAX_NAME) return `اسم التصنيف يجب ألا يزيد عن ${MAX_NAME} حرفًا`; // الاسم طويل
  const existing = await categoryModel.findOne({ name: name.trim() }); // البحث عن اسم مطابق
  if (existing && String(existing._id) !== currentId) return "هذا التصنيف موجود من قبل"; // الاسم مكرر
  return ""; // الاسم سليم
}; // نهاية الدالة

export const getCategories = async () => { // جلب كل التصنيفات
  const categories = await categoryModel.find().sort({ name: 1 }); // مرتبة بالاسم
  return { statusCode: 200, data: categories.map(publicCategory) }; // نرجع القائمة
}; // نهاية الدالة

export const createCategory = async (name: string) => { // إضافة تصنيف
  const error = await checkName(name); // فحص الاسم
  if (error) return { statusCode: 400, data: error }; // نرجع الخطأ إن وجد
  const category = await categoryModel.create({ name: name.trim() }); // حفظ التصنيف
  notify("products"); // تحديث كل الأجهزة
  return { statusCode: 201, data: publicCategory(category) }; // نرجع التصنيف الجديد
}; // نهاية الدالة

export const updateCategory = async (id: string, name: string) => { // تعديل اسم تصنيف
  const category = mongoose.isValidObjectId(id) ? await categoryModel.findById(id) : null; // البحث عن التصنيف
  if (!category) return { statusCode: 404, data: "التصنيف غير موجود" }; // غير موجود
  const error = await checkName(name, id); // فحص الاسم الجديد
  if (error) return { statusCode: 400, data: error }; // نرجع الخطأ إن وجد
  category.name = name.trim(); // تغيير الاسم
  await category.save(); // حفظ التعديل
  notify("products"); // تحديث كل الأجهزة
  return { statusCode: 200, data: publicCategory(category) }; // نرجع التصنيف بعد التعديل
}; // نهاية الدالة

export const deleteCategory = async (id: string) => { // حذف تصنيف
  if (mongoose.isValidObjectId(id) && (await productModel.exists({ category: id }))) { // إذا فيه منتجات تابعة له
    return { statusCode: 400, data: "لا يمكن حذف التصنيف لأن فيه منتجات" }; // نرفض الحذف
  } // نهاية الشرط
  const category = mongoose.isValidObjectId(id) ? await categoryModel.findByIdAndDelete(id) : null; // البحث والحذف
  if (!category) return { statusCode: 404, data: "التصنيف غير موجود" }; // غير موجود
  notify("products"); // تحديث كل الأجهزة
  return { statusCode: 200, data: publicCategory(category) }; // نرجع التصنيف المحذوف
}; // نهاية الدالة
