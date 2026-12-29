import { useState, type ChangeEvent, type FormEvent } from "react"; // أدوات React
import { ImagePlus, LoaderCircle } from "lucide-react"; // الأيقونات
import Dialog from "./Dialog"; // اللوحة المنزلقة
import Field from "./Field"; // الحقل مع خطئه
import { apiRequest } from "../services/api"; // دالة الطلبات
import ImageLink from "./ImageLink"; // خانة رابط الصورة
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

type Errors = Record<string, string>; // رسالة خطأ لكل حقل

const SERVER_ERRORS = [ // كلمات رسائل السيرفر، لنعرض كل رسالة بجانب حقلها
  ["الباركود", "barcode"], ["اسم", "name"], ["الاسم", "name"], ["المواصفات", "specs"], ["تصنيف", "categoryId"], // النصوص
  ["سعر الشراء", "cost"], ["سعر البيع", "price"], ["الكمية", "quantity"], ["حد التنبيه", "minQuantity"], ["الصورة", "image"], // الأرقام والصورة
]; // نهاية القائمة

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
  const [fetching, setFetching] = useState(false); // هل صورة الرابط في الطريق
  const [image, setImage] = useState<string>(); // صورة جديدة، أو فارغ للحذف، أو undefined بدون تغيير
  const [errors, setErrors] = useState<Errors>({}); // الأخطاء
  const [saving, setSaving] = useState(false); // هل الحفظ جاري

  const oldImage = product?.imageUrl ? `${BASE_URL}${product.imageUrl}` : ""; // الصورة المحفوظة
  const preview = image ?? oldImage; // الصورة المعروضة
  const whole = form.unit === "piece" || form.unit === "box"; // القطعة والعلبة بدون كسور
  const step = whole ? "1" : "0.001"; // الكسور للكيلو والمتر فقط
  const title = product ? "تعديل المنتج" : "منتج جديد"; // العنوان

  const bind = (field: keyof typeof form) => ({ // ربط الحقل بالحالة
    id: field, // رقم الحقل
    value: form[field], // القيمة الحالية
    "aria-invalid": Boolean(errors[field]), // هل فيه خطأ
    "aria-describedby": errors[field] ? `${field}-error` : undefined, // ربطه برسالة الخطأ
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { // عند الكتابة
      setForm((current) => ({ ...current, [field]: e.target.value })); // تحديث الحقل فقط
      setErrors((current) => ({ ...current, [field]: "", form: "" })); // إخفاء خطئه
    }, // نهاية الكتابة
  }); // نهاية الدالة

  const showErrors = (found: Errors) => { // عرض الأخطاء والانتقال إلى أولها
    setErrors(found); // حفظ الأخطاء
    const first = Object.keys(form).find((field) => found[field]); // أول حقل فيه خطأ
    if (first) document.getElementById(first)?.focus(); // الانتقال إليه
  }; // نهاية الدالة

  const checkForm = () => { // فحص الحقول قبل الإرسال
    const found: Errors = {}; // الأخطاء الموجودة
    if (!form.name.trim()) found.name = "اكتب اسم المنتج"; // الاسم ناقص
    if (!form.categoryId) found.categoryId = "اختر التصنيف"; // التصنيف ناقص
    if (product && whole && !Number.isInteger(product.quantity)) found.unit = "الكمية الحالية فيها كسور، صححها من صفحة المخزون أولًا"; // تغيير الوحدة إلى قطعة أو علبة
    for (const field of ["cost", "price", "quantity", "minQuantity"] as const) { // الحقول الرقمية
      if (product && field === "quantity") continue; // الكمية عند التعديل من صفحة المخزون
      const value = Number(form[field]); // تحويل النص إلى رقم
      const isStock = field === "quantity" || field === "minQuantity"; // هل هو حقل كمية
      if (form[field] === "" || value < 0) found[field] = "اكتب رقمًا، صفر أو أكثر"; // ناقص أو سالب
      else if (isStock && whole && !Number.isInteger(value)) found[field] = "بدون كسور مع القطعة والعلبة"; // كسر غير مسموح
    } // نهاية الفحص
    return found; // نرجع الأخطاء
  }; // نهاية الدالة

  const handleImage = async (e: ChangeEvent<HTMLInputElement>) => { // عند اختيار صورة
    const file = e.target.files?.[0]; // أول ملف
    e.target.value = ""; // يسمح باختيار نفس الملف مرة ثانية
    if (!file) return; // لم يختر شيئًا
    try { // نحاول القراءة
      setImage(await shrinkImage(file)); // حفظ الصورة المصغرة
      setErrors((current) => ({ ...current, image: "" })); // مسح الخطأ السابق
    } catch (err) { // إذا صار خطأ
      setErrors((current) => ({ ...current, image: (err as Error).message })); // عرض الخطأ
    } // نهاية المحاولة
  }; // نهاية الدالة

  const handleSubmit = async (e: FormEvent) => { // عند الضغط على حفظ
    e.preventDefault(); // منع تحديث الصفحة
    const found = checkForm(); // فحص الحقول
    showErrors(found); // عرض الأخطاء إن وجدت
    if (Object.keys(found).length > 0) return; // لا نرسل بيانات ناقصة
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
      const message = (err as Error).message; // نص الخطأ
      const field = SERVER_ERRORS.find(([word]) => message.includes(word))?.[1] ?? "form"; // الحقل المقصود، أو أسفل النموذج
      showErrors({ [field]: message }); // عرض الخطأ بجانب حقله
      setSaving(false); // السماح بالمحاولة مرة ثانية
    } // نهاية المحاولة
  }; // نهاية الدالة

  return ( // واجهة النموذج
    <Dialog kind="panel" title={title} onClose={saving ? () => {} : onCancel}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-body">
          <Field id="name" label="اسم المنتج" error={errors.name}><input data-focus {...bind("name")} maxLength={100} /></Field>
          <Field id="specs" label="المواصفات (اختياري)" error={errors.specs}><input {...bind("specs")} maxLength={100} placeholder="المقاس أو اللون أو الموديل" /></Field>
          <div className="pair"> {/* حقلان في كل سطر */}
            <Field id="categoryId" label="التصنيف" error={errors.categoryId}>
              <select {...bind("categoryId")}>
                <option value="" disabled>اختر التصنيف</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </Field>
            <Field id="unit" label="وحدة البيع" error={errors.unit}>
              <select {...bind("unit")}>
                {Object.entries(UNIT_NAMES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </Field>
            <Field id="cost" label="سعر الشراء مع الضريبة" error={errors.cost}><input type="number" inputMode="decimal" min="0" step="0.01" {...bind("cost")} /></Field>
            <Field id="price" label="سعر البيع مع الضريبة" error={errors.price}><input type="number" inputMode="decimal" min="0" step="0.01" {...bind("price")} /></Field>
            {!product && <Field id="quantity" label="الكمية" error={errors.quantity}><input type="number" inputMode="decimal" min="0" step={step} {...bind("quantity")} /></Field>} {/* عند الإضافة فقط */}
            <Field id="minQuantity" label="حد التنبيه" error={errors.minQuantity}><input type="number" inputMode="decimal" min="0" step={step} {...bind("minQuantity")} /></Field>
          </div>
          <Field id="barcode" label="الباركود (اختياري)" error={errors.barcode}><input {...bind("barcode")} dir="ltr" maxLength={50} /></Field>
          <div className="field">
            <span>الصورة (اختياري)</span>
            <div className="upload">
              {preview && <img src={preview} alt="صورة المنتج" />} {/* إذا فيه صورة نعرضها */}
              <label className="button"><ImagePlus size={18} aria-hidden="true" />{preview ? "تغيير الصورة" : "اختيار صورة"}<input type="file" accept="image/*" onChange={handleImage} /></label>
              {preview && <button type="button" className="button" onClick={() => setImage("")}>حذف الصورة</button>}
            </div>
            <ImageLink onImage={(value) => { setImage(value); setErrors((current) => ({ ...current, image: "" })); }} onBusy={setFetching} /> {/* أو من رابط */}
            {errors.image && <p className="error" role="alert">{errors.image}</p>}
          </div>
        </div>
        <footer>
          {errors.form && <p className="error" role="alert">{errors.form}</p>} {/* خطأ عام مثل انقطاع الاتصال */}
          <button type="submit" className="button primary" disabled={saving || fetching}>{saving && <LoaderCircle className="spin" size={18} aria-hidden="true" />}{saving ? "جاري الحفظ" : "حفظ المنتج"}</button> {/* زر الحفظ */}
          <button type="button" className="button" onClick={onCancel} disabled={saving}>إلغاء</button> {/* زر الإلغاء */}
        </footer>
      </form>
    </Dialog>
  ); // نهاية الواجهة
}; // نهاية المكون

export default ProductForm; // تصدير المكون
