import mongoose, { Schema } from "mongoose"; // للتعامل مع MongoDB

interface ICounter { // شكل العداد
  _id: string; // اسم العداد
  value: number; // آخر رقم مستخدم
} // نهاية الواجهة

const counterSchema = new Schema<ICounter>({ // مخطط العداد في القاعدة
  _id: { type: String, required: true }, // الاسم هو الرقم المعرف
  value: { type: Number, default: 0 }, // يبدأ من صفر
}); // نهاية المخطط

const counterModel = mongoose.model<ICounter>("counter", counterSchema); // نموذج العداد

export const nextNumber = async (name: string) => { // يرجع الرقم التالي، ولا يتكرر حتى لو باع كاشيران في نفس اللحظة
  const counter = await counterModel.findOneAndUpdate({ _id: name }, { $inc: { value: 1 } }, { upsert: true, returnDocument: "after" }); // زيادة العداد
  return counter.value; // نرجع الرقم الجديد
}; // نهاية الدالة
