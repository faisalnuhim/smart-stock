import mongoose, { Schema, Document } from "mongoose"; // للتعامل مع MongoDB

export interface ICategory extends Document { // شكل التصنيف
  name: string; // اسم التصنيف
} // نهاية الواجهة

const categorySchema = new Schema<ICategory>({ // مخطط التصنيف في القاعدة
  name: { type: String, required: true, unique: true, trim: true }, // مطلوب ولا يتكرر
}); // نهاية المخطط

export const categoryModel = mongoose.model<ICategory>("category", categorySchema); // تصدير النموذج
