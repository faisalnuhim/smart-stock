import { useState, type FormEvent } from "react"; // أدوات React
import { Check, LoaderCircle, X } from "lucide-react"; // الأيقونات
import DraftImage from "./DraftImage"; // صورة المنتج
import { apiRequest } from "../services/api"; // دالة الطلبات
import { applyChange, CHANGE_NAMES, isDelete } from "../services/draft"; // تنفيذ التغييرات
import { isWhole } from "../services/stock"; // فحص الوحدة
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول
import { UNIT_NAMES, type Category, type Draft, type Product } from "../types"; // الأنواع المشتركة

interface Props { // ما تستقبله البطاقة
  draft: Draft; // ما جهزه المساعد
  onDone: (result: string) => void; // تنفذ بعد التأكيد أو الإلغاء، بوصف ما حدث
} // نهاية الواجهة

const FIELDS = [["price", "سعر البيع"], ["cost", "سعر الشراء"], ["quantity", "الكمية"]] as const; // الأرقام التي يراجعها المدير
type Numbers = Record<(typeof FIELDS)[number][0], string>; // الأرقام كما تكتب

const DraftCard = ({ draft, onDone }: Props) => { // بطاقة مراجعة، ولا يتغير شيء قبل الضغط على تأكيد
  const { token } = useAuth(); // أخذ التوكن
  const { categories, products, changes } = draft; // محتوى البطاقة
  const [numbers, setNumbers] = useState<Numbers[]>(() => products.map((p) => ({ price: String(p.price ?? ""), cost: String(p.cost ?? ""), quantity: String(p.quantity ?? "") }))); // أرقام المنتجات الجديدة
  const [images, setImages] = useState<Record<string, string>>({}); // الصور المختارة
  const [loading, setLoading] = useState<string[]>([]); // الصور التي ما زلنا نجلبها
  const [categoryIds, setCategoryIds] = useState<Record<string, string>>({}); // التصنيفات التي أضفناها وأرقامها
  const [done, setDone] = useState<string[]>([]); // ما انتهى من المنتجات والتغييرات
  const [error, setError] = useState(""); // رسالة الخطأ
  const [saving, setSaving] = useState(false); // هل التنفيذ جاري
  const [closed, setClosed] = useState(""); // حالة البطاقة بعد انتهائها

  const deletes = changes.some(isDelete); // هل فيها حذف
  const onlyDeletes = categories.length + products.length === 0 && changes.every(isDelete); // هل كلها حذف
  const setImage = (key: string, image: string) => setImages((current) => ({ ...current, [key]: image })); // حفظ صورة
  const setBusy = (key: string, busy: boolean) => setLoading((current) => [...current.filter((k) => k !== key), ...(busy ? [key] : [])]); // حالة جلب صورة
  const change = (index: number, field: keyof Numbers, value: string) => // تغيير رقم في منتج
    setNumbers((current) => current.map((row, i) => (i === index ? { ...row, [field]: value } : row))); // باقي المنتجات كما هي

  const wrong = (index: number, field: keyof Numbers) => { // هل الرقم ناقص أو غير صحيح
    const value = numbers[index][field]; // المكتوب
    return value === "" || !(Number(value) >= 0) || (field === "quantity" && isWhole(products[index]) && !Number.isInteger(Number(value))); // القطعة والعلبة بدون كسور
  }; // نهاية الدالة

  const numbersReady = products.every((_, index) => FIELDS.every(([field]) => !wrong(index, field))); // هل كل الأرقام مكتوبة
  const imagesReady = changes.every((c, index) => !c.askImage || images[`change ${index}`]) && loading.length === 0; // هل اختيرت الصور المطلوبة ووصلت كلها

  const finish = (status: string, result: string) => { // إنهاء البطاقة
    setClosed(status); // عرض حالتها
    onDone(result); // إخبار المحادثة
  }; // نهاية الدالة

  const handleConfirm = async (e: FormEvent) => { // عند الضغط على تأكيد
    e.preventDefault(); // منع تحديث الصفحة
    if (!numbersReady || !imagesReady || saving) return; // فيه شيء ناقص
    setError(""); // مسح الخطأ السابق
    setSaving(true); // بدأ التنفيذ
    const ids = { ...categoryIds }; // أرقام التصنيفات
    const finished = [...done]; // ما انتهى حتى الآن
    let current = ""; // الاسم الذي نعمل عليه، لعرضه مع الخطأ
    try { // نحاول التنفيذ
      for (const name of categories) { // إضافة التصنيفات أولًا
        if (ids[name]) continue; // أضفناه في محاولة سابقة
        current = name; // للخطأ
        ids[name] = (await apiRequest<Category>("/category", token, "POST", { name })).id; // إضافة التصنيف
      } // نهاية التصنيفات
      for (const [index, product] of products.entries()) { // ثم المنتجات الجديدة
        const key = `product ${index}`; // اسمه في البطاقة
        if (finished.includes(key)) continue; // أضفناه في محاولة سابقة
        const { name, specs, category, categoryId, barcode, unit, minQuantity } = product; // بيانات المنتج
        const { price, cost, quantity } = numbers[index]; // الأرقام بعد المراجعة
        current = name; // للخطأ
        await apiRequest<Product>("/product", token, "POST", { name, specs, barcode, unit, minQuantity, categoryId: categoryId || ids[category], price: Number(price), cost: Number(cost), quantity: Number(quantity), image: images[key] }); // إضافة المنتج
        finished.push(key); // انتهى
      } // نهاية المنتجات
      for (const [index, item] of changes.entries()) { // ثم التعديلات والحذف بترتيبها
        const key = `change ${index}`; // اسمه في البطاقة
        if (finished.includes(key)) continue; // نفذناه في محاولة سابقة
        current = item.name; // للخطأ
        await applyChange(item, images[key], token); // تنفيذ التغيير
        finished.push(key); // انتهى
      } // نهاية التغييرات
      finish("تم التنفيذ", "أكد المدير البطاقة ونُفذ كل ما فيها"); // نجح كل شيء
    } catch (err) { // إذا صار خطأ
      setError(`«${current}»: ${(err as Error).message}`); // عرض الخطأ مع الاسم
    } finally { // في كل الحالات
      setCategoryIds(ids); // تذكر ما أضيف حتى لا يتكرر
      setDone(finished); // تذكر ما انتهى
      setSaving(false); // انتهى التنفيذ
    } // نهاية المحاولة
  }; // نهاية الدالة

  const handleCancel = () => { // عند الإلغاء
    const some = done.length > 0 || Object.keys(categoryIds).length > 0; // هل نفذ جزء منها
    finish(some ? "نُفذ جزء منها، وأُلغي الباقي" : "أُلغيت، ولم يتغير شيء", some ? "نُفذ جزء من البطاقة وألغى المدير الباقي" : "ألغى المدير البطاقة ولم يتغير شيء"); // إنهاء البطاقة
  }; // نهاية الدالة

  const mark = (finished: boolean) => finished && <Check size={16} aria-label="تم" />; // علامة ما انتهى
  const locked = (key: string) => saving || Boolean(closed) || done.includes(key); // هل نمنع التعديل

  return ( // واجهة البطاقة
    <form className="draft" onSubmit={handleConfirm} noValidate>
      {categories.map((name) => <p key={name}>{mark(Boolean(categoryIds[name]))}تصنيف جديد: <strong>{name}</strong></p>)}

      {products.map((product, index) => { // كل منتج جديد مع أرقامه وصورته
        const key = `product ${index}`; // اسمه في البطاقة
        return (
          <fieldset key={key} disabled={locked(key)}>
            <legend>{mark(done.includes(key))}<strong>{product.name}</strong> <small>{[product.specs, product.category, UNIT_NAMES[product.unit]].filter(Boolean).join("، ")}</small></legend>
            <div className="draft-numbers">
              {FIELDS.map(([field, label]) => (
                <label key={field}>{label}<input type="number" inputMode="decimal" min="0" step={field !== "quantity" ? "0.01" : isWhole(product) ? "1" : "0.001"} value={numbers[index][field]} placeholder="ناقص" onChange={(e) => change(index, field, e.target.value)} /></label>
              ))}
            </div>
            <DraftImage image={images[key]} initial={product.imageUrl} onImage={(image) => setImage(key, image)} onBusy={(busy) => setBusy(key, busy)} />
          </fieldset>
        );
      })}

      {changes.map((item, index) => { // كل تعديل أو حذف
        const key = `change ${index}`; // اسمه في البطاقة
        return (
          <fieldset key={key} className={isDelete(item) ? "draft-change delete" : "draft-change"} disabled={locked(key)}>
            <legend>{mark(done.includes(key))}<strong>{CHANGE_NAMES[item.kind]}:</strong> {item.name}</legend>
            {item.lines.length > 0 && <dl>{item.lines.map(({ label, before, after }) => <div key={label}><dt>{label}:</dt><dd>{before && <>من <s>{before}</s> إلى </>}<b>{after}</b></dd></div>)}</dl>}
            {item.askImage && <DraftImage image={images[key]} initial={item.imageUrl} onImage={(image) => setImage(key, image)} onBusy={(busy) => setBusy(key, busy)} />}
          </fieldset>
        );
      })}

      {deletes && !closed && <p className="draft-warning">لا يمكن التراجع عن الحذف. الفواتير السابقة لا تتأثر.</p>}
      {error && <p className="error" role="alert">{error}</p>} {/* خطأ التنفيذ */}
      {closed ? <p className="draft-status">{closed}</p> : ( // الأزرار قبل الانتهاء
        <div className="draft-actions">
          <button type="submit" className={deletes ? "button danger" : "button primary"} disabled={!numbersReady || !imagesReady || saving}>{saving ? <LoaderCircle className="spin" size={17} aria-hidden="true" /> : <Check size={17} aria-hidden="true" />}{saving ? "جاري التنفيذ" : onlyDeletes ? "تأكيد الحذف" : "تأكيد"}</button>
          <button type="button" className="button" onClick={handleCancel} disabled={saving}><X size={17} aria-hidden="true" />إلغاء</button>
          {!numbersReady ? <small>أكمل الأرقام الناقصة</small> : !imagesReady && <small>{loading.length > 0 ? "ننتظر وصول الصورة" : "أضف الصورة الجديدة"}</small>}
        </div>
      )}
    </form>
  ); // نهاية الواجهة
}; // نهاية المكون

export default DraftCard; // تصدير المكون
