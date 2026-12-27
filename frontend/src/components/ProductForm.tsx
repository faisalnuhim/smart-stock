import { useState, type ChangeEvent, type FormEvent, type ReactNode } from "react"; // أدوات React
import { apiRequest } from "../services/api"; // دالة الطلبات
import { shrinkImage } from "../services/image"; // تصغير الصورة
import { BASE_URL } from "../constants/baseUrl"; // رابط الباك اند
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول
import { UNIT_NAMES, type Category, type Product } from "../types"; // الأنواع المشتركة

interface Props { // ما يستقبله النموذج
  product: Product | null; // المنتج الذي نعدله، أو null عند الإضافة
  categories: Category[]; // قائمة التصنيفات
  onSaved: (product: Product) => void; // تنفذ بعد نجاح الحفظ
  onCancel: () => void; // تنفذ عند الإلغاء
} // نهاية الواجهة

const Field = ({ label, children }: { label: string; children: ReactNode }) => ( // حقل مع عنوانه
  <label style={{ display: "flex", flexDirection: "column", gap: 4, textAlign: "start" }}>{label}{children}</label>
); // نهاية المكون

const ProductForm = ({ product, categories, onSaved, onCancel }: Props) => { // نموذج إضافة منتج أو تعديله
  const { token } = useAuth(); // أخذ التوكن
  const [form, setForm] = useState({ // بيانات النموذج، تبدأ من المنتج أو فارغة
    name: product?.name ?? "", // الاسم
    specs: product?.specs ?? "", // المواصفات
    categoryId: product?.categoryId ?? "", // التصنيف
    barcode: product?.barcode ?? "", // الباركود
    unit: product?.unit ?? "piece", // وحدة البيع
    cost: String(product?.cost ?? ""), // سعر الشراء
    price: String(product?.price ?? ""), // سعر البيع
    quantity: String(product?.quantity ?? ""), // الكمية
    minQuantity: String(product?.minQuantity ?? "0"), // حد التنبيه
  }); // نهاية البيانات
  const [image, setImage] = useState<string>(); // صورة جديدة، أو فارغ للحذف، أو undefined بدون تغيير
  const [error, setError] = useState(""); // رسالة الخطأ
  const [saving, setSaving] = useState(false); // هل الحفظ جاري

  const oldImage = product?.imageUrl ? `${BASE_URL}${product.imageUrl}` : ""; // الصورة المحفوظة
  const preview = image ?? oldImage; // الصورة المعروضة
  const step = form.unit === "piece" || form.unit === "box" ? "1" : "0.001"; // الكسور للكيلو والمتر فقط

  const bind = (field: keyof typeof form) => ({ // ربط الحقل بالحالة
    value: form[field], // القيمة الحالية
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => // عند الكتابة
      setForm((current) => ({ ...current, [field]: e.target.value })), // تحديث الحقل فقط
  }); // نهاية الدالة

  const handleImage = async (e: ChangeEvent<HTMLInputElement>) => { // عند اختيار صورة
    const file = e.target.files?.[0]; // أول ملف
    e.target.value = ""; // يسمح باختيار نفس الملف مرة ثانية
    if (!file) return; // لم يختر شيئًا
    setError(""); // مسح الخطأ السابق
    try { // نحاول القراءة
      setImage(await shrinkImage(file)); // حفظ الصورة المصغرة
    } catch (err) { // إذا صار خطأ
      setError((err as Error).message); // عرض الخطأ
    } // نهاية المحاولة
  }; // نهاية الدالة

  const handleSubmit = async (e: FormEvent) => { // عند الضغط على حفظ
    e.preventDefault(); // منع تحديث الصفحة
    setError(""); // مسح الخطأ السابق
    setSaving(true); // بدأ الحفظ
    try { // نحاول الحفظ
      const body = { // البيانات المرسلة
        ...form, // كل الحقول
        cost: Number(form.cost), // تحويل النص إلى رقم
        price: Number(form.price), // تحويل النص إلى رقم
        quantity: Number(form.quantity), // تحويل النص إلى رقم
        minQuantity: Number(form.minQuantity), // تحويل النص إلى رقم
        image, // لا ترسل إذا لم تتغير
      }; // نهاية البيانات
      onSaved(await apiRequest<Product>(product ? `/product/${product.id}` : "/product", token, product ? "PUT" : "POST", body)); // تعديل أو إضافة
    } catch (err) { // إذا صار خطأ
      setError((err as Error).message); // عرض الخطأ
      setSaving(false); // السماح بالمحاولة مرة ثانية
    } // نهاية المحاولة
  }; // نهاية الدالة

  return ( // واجهة النموذج
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 400, margin: "24px auto" }}>
      <h2>{product ? "تعديل المنتج" : "منتج جديد"}</h2> {/* العنوان */}
      <Field label="اسم المنتج"><input {...bind("name")} maxLength={100} required /></Field>
      <Field label="المواصفات (اختياري)"><input {...bind("specs")} maxLength={100} placeholder="المقاس أو اللون أو الموديل" /></Field>
      <Field label="التصنيف">
        <select {...bind("categoryId")} required>
          <option value="" disabled>اختر التصنيف</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
      </Field>
      <Field label="الباركود (اختياري)"><input {...bind("barcode")} maxLength={50} /></Field>
      <Field label="وحدة البيع">
        <select {...bind("unit")}>
          {Object.entries(UNIT_NAMES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </Field>
      <Field label="سعر الشراء"><input type="number" min="0" step="0.01" {...bind("cost")} required /></Field>
      <Field label="سعر البيع"><input type="number" min="0" step="0.01" {...bind("price")} required /></Field>
      <Field label="الكمية"><input type="number" min="0" step={step} {...bind("quantity")} required /></Field>
      <Field label="حد التنبيه"><input type="number" min="0" step={step} {...bind("minQuantity")} required /></Field>
      <Field label="الصورة (اختياري)"><input type="file" accept="image/*" onChange={handleImage} /></Field>
      {preview && ( // إذا فيه صورة نعرضها مع زر الحذف
        <div>
          <img src={preview} alt="صورة المنتج" style={{ width: 120, height: 120, objectFit: "contain", background: "white" }} />
          <br />
          <button type="button" onClick={() => setImage("")}>حذف الصورة</button>
        </div>
      )}
      {error && <p style={{ color: "tomato" }}>{error}</p>} {/* عرض الخطأ إن وجد */}
      <button type="submit" disabled={saving}>{saving ? "جاري الحفظ..." : "حفظ"}</button> {/* زر الحفظ */}
      <button type="button" onClick={onCancel}>إلغاء</button> {/* زر الإلغاء */}
    </form>
  ); // نهاية الواجهة
}; // نهاية المكون

export default ProductForm; // تصدير المكون
