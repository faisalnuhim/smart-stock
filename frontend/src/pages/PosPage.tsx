import { useEffect, useRef, useState, type FormEvent } from "react"; // أدوات React
import { AnimatePresence, motion } from "motion/react"; // مكتبة الحركة
import { Banknote, CreditCard, LoaderCircle, Minus, Plus, Search, Trash2, X } from "lucide-react"; // الأيقونات
import Notice from "../components/Notice"; // رسالة القائمة الفارغة
import ProductImage from "../components/ProductImage"; // صورة المنتج
import Receipt from "../components/Receipt"; // الفاتورة
import Skeleton from "../components/Skeleton"; // هيكل التحميل
import { apiRequest } from "../services/api"; // دالة الطلبات
import { formatMoney, formatQuantity, roundMoney } from "../services/format"; // عرض الأرقام
import { isWhole, newRequestId } from "../services/stock"; // فحص الوحدة ورقم الطلب
import { EASE } from "../constants/motion"; // منحنى الحركة
import { useLive } from "../context/Live/LiveContext"; // التحديث المباشر
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول
import { useToast } from "../context/Toast/ToastContext"; // رسائل النجاح والخطأ
import { UNIT_NAMES, type Payment, type Product, type Sale } from "../types"; // الأنواع المشتركة

const CASHIER_DISCOUNT = 10; // أعلى خصم للكاشير بالنسبة المئوية، والسيرفر يتحقق منه أيضًا
const MAX_VISIBLE = 60; // أكثر عدد منتجات معروضة، والباقي يظهر بالبحث

interface CartLine { // سطر في السلة
  id: string; // رقم المنتج
  quantity: string; // الكمية كما كتبت
} // نهاية الواجهة


const lineError = (product: Product, quantity: number) => { // خطأ الكمية إن وجد
  if (!(quantity > 0)) return "اكتب الكمية"; // فارغة أو صفر
  if (isWhole(product) && !Number.isInteger(quantity)) return "بدون كسور"; // كسر غير مسموح
  if (quantity > product.quantity) return `المتوفر ${formatQuantity(product.quantity)}`; // أكثر من المتوفر
  return ""; // الكمية سليمة
}; // نهاية الدالة

const PosPage = () => { // شاشة البيع
  const { token, user } = useAuth(); // التوكن والمستخدم
  const showToast = useToast(); // إظهار الرسائل
  const [products, setProducts] = useState<Product[]>([]); // المنتجات
  const [loading, setLoading] = useState(true); // هل التحميل جاري
  const [error, setError] = useState(""); // خطأ التحميل
  const [attempt, setAttempt] = useState(0); // رقم محاولة التحميل
  useLive(["products"], () => setAttempt((current) => current + 1)); // تحديث البيانات إذا تغيرت في أي جهاز
  const [search, setSearch] = useState(""); // نص البحث
  const [cart, setCart] = useState<CartLine[]>([]); // السلة
  const [payment, setPayment] = useState<Payment>("cash"); // طريقة الدفع
  const [discountKind, setDiscountKind] = useState<"percent" | "amount">("percent"); // نوع الخصم: نسبة أو مبلغ
  const [discountText, setDiscountText] = useState<string | null>(null); // قيمة الخصم المكتوبة، أو null إذا الخانة مغلقة
  const [received, setReceived] = useState(""); // المبلغ المستلم
  const [saving, setSaving] = useState(false); // هل الحفظ جاري
  const [sale, setSale] = useState<Sale | null>(null); // الفاتورة بعد البيع
  const requestId = useRef(newRequestId()); // رقم الطلب الحالي
  const searchInput = useRef<HTMLInputElement>(null); // خانة البحث
  const cartPanel = useRef<HTMLElement>(null); // لوحة السلة

  useEffect(() => { // عند فتح الصفحة وبعد كل بيع
    let active = true; // هل الطلب ما زال مطلوبًا
    apiRequest<Product[]>("/product", token) // طلب المنتجات
      .then((list) => { // بعد وصولها
        if (!active) return; // جاء طلب أحدث
        setError(""); // مسح الخطأ السابق
        setProducts(list); // حفظها بالكميات والأسعار الجديدة
        setCart((current) => current.filter((line) => list.some((p) => p.id === line.id))); // إزالة ما حذفه المدير
      }) // نهاية النجاح
      .catch((err: Error) => setError(err.message)) // عرض الخطأ
      .finally(() => setLoading(false)); // انتهى التحميل
    return () => { active = false; }; // نتجاهل الرد القديم
  }, [token, attempt]); // يعاد عند طلب التحديث

  const refresh = () => setAttempt((current) => current + 1); // تحديث الكميات والأسعار

  const retry = () => { // إعادة التحميل بعد الخطأ
    setError(""); // مسح الخطأ
    setLoading(true); // إظهار هيكل التحميل
    refresh(); // محاولة جديدة
  }; // نهاية الدالة

  const text = search.trim().toLowerCase(); // نص البحث بشكل موحد
  const matches = products.filter((product) => `${product.name} ${product.specs} ${product.barcode}`.toLowerCase().includes(text)); // المنتجات المطابقة

  const lines = cart.flatMap((line) => { // أسطر السلة مع بيانات منتجاتها
    const product = products.find((p) => p.id === line.id); // بيانات المنتج
    if (!product) return []; // غير موجود
    const quantity = Number(line.quantity); // الكمية كرقم
    const problem = lineError(product, quantity); // خطأ الكمية
    return [{ ...line, product, amount: quantity, problem, total: quantity > 0 ? roundMoney(product.price * quantity) : 0 }]; // السطر كاملًا
  }); // نهاية الأسطر
  const subtotal = roundMoney(lines.reduce((sum, line) => sum + line.total, 0)); // الإجمالي قبل الخصم
  const discountValue = Number(discountText ?? 0); // قيمة الخصم كرقم
  const discount = roundMoney(discountKind === "percent" ? (subtotal * discountValue) / 100 : discountValue); // مبلغ الخصم
  const discountError = discountValue < 0 || discount > subtotal ? "الخصم غير صحيح" // سالب أو أكبر من الإجمالي
    : user?.role !== "admin" && discount > roundMoney((subtotal * CASHIER_DISCOUNT) / 100) ? `أعلى خصم لك ${CASHIER_DISCOUNT}%` : ""; // تجاوز حد الكاشير
  const total = discountError ? subtotal : roundMoney(subtotal - discount); // الإجمالي شامل الضريبة بعد الخصم
  const change = roundMoney(Number(received) - total); // الباقي للعميل
  const paid = payment === "card" || (received !== "" && change >= 0); // هل المبلغ كافٍ
  const ready = lines.length > 0 && lines.every((line) => !line.problem) && !discountError && paid; // هل البيع جاهز

  const changeCart = (update: (current: CartLine[]) => CartLine[]) => { // تغيير السلة
    requestId.current = newRequestId(); // سلة مختلفة تعني طلبًا جديدًا
    setCart(update); // حفظ التغيير
  }; // نهاية الدالة

  const changeDiscount = (kind: "percent" | "amount", text: string | null) => { // تغيير الخصم
    requestId.current = newRequestId(); // إجمالي مختلف يعني طلبًا جديدًا
    setDiscountKind(kind); // نوعه
    setDiscountText(text); // قيمته
  }; // نهاية الدالة

  const setQuantity = (id: string, quantity: string) => // تغيير كمية منتج
    changeCart((current) => current.map((line) => (line.id === id ? { ...line, quantity } : line))); // باقي الأسطر كما هي

  const removeLine = (id: string) => changeCart((current) => current.filter((line) => line.id !== id)); // إزالة منتج

  const step = (product: Product, by: number) => { // زيادة الكمية أو نقصها بواحد
    const current = Number(cart.find((line) => line.id === product.id)?.quantity ?? 0); // الكمية الحالية
    const next = Math.round((current + by) * 1000) / 1000; // الكمية الجديدة
    if (next > product.quantity && by > 0) { // أكثر من المتوفر
      showToast(product.quantity === 0 ? `«${product.name}» نفد من المخزون` : `المتوفر من «${product.name}» هو ${formatQuantity(product.quantity)} فقط`, true); // تنبيه
      return; // نوقف هنا
    } // نهاية الشرط
    if (next > 0) setQuantity(product.id, String(next)); // حفظ الكمية
  }; // نهاية الدالة

  const addProduct = (product: Product) => { // إضافة منتج إلى السلة
    if (cart.some((line) => line.id === product.id)) step(product, 1); // موجود، نزيد كميته
    else if (product.quantity === 0) showToast(`«${product.name}» نفد من المخزون`, true); // لا توجد كمية
    else changeCart((current) => [...current, { id: product.id, quantity: String(Math.min(1, product.quantity)) }]); // جديد، ونبدأ بواحد
  }; // نهاية الدالة

  const handleSearch = (e: FormEvent) => { // عند الضغط على Enter، وقارئ الباركود يضغطه تلقائيًا
    e.preventDefault(); // منع تحديث الصفحة
    if (!text) return; // البحث فارغ
    const product = products.find((p) => p.barcode.toLowerCase() === text) ?? (matches.length === 1 ? matches[0] : undefined); // باركود مطابق، أو نتيجة واحدة
    if (product) { // إذا وجدناه
      addProduct(product); // إضافته للسلة
      setSearch(""); // تجهيز البحث للمنتج التالي
    } else if (matches.length === 0) { // إذا لا توجد نتائج
      showToast("لا يوجد منتج بهذا الاسم أو الباركود", true); // تنبيه
      searchInput.current?.select(); // تحديد النص ليكتب فوقه
    } // نهاية الشرط
  }; // نهاية الدالة

  const handleSell = async (e: FormEvent) => { // عند إتمام البيع
    e.preventDefault(); // منع تحديث الصفحة
    if (!ready || saving) return; // السلة غير جاهزة
    setSaving(true); // بدأ الحفظ
    try { // نحاول البيع
      const body = { // البيانات المرسلة
        requestId: requestId.current, // رقم الطلب
        items: lines.map((line) => ({ productId: line.id, quantity: line.amount })), // المنتجات والكميات
        payment, // طريقة الدفع
        ...(payment === "cash" ? { received: Number(received) } : {}), // المبلغ المستلم للنقدي
        ...(discount > 0 ? { discount: { kind: discountKind, value: discountValue } } : {}), // الخصم إن وجد
        expectedTotal: total, // الإجمالي الظاهر
      }; // نهاية البيانات
      setSale(await apiRequest<Sale>("/sale", token, "POST", body)); // حفظ البيع وعرض الفاتورة
      changeCart(() => []); // تفريغ السلة
      changeDiscount("percent", null); // إلغاء الخصم
      setReceived(""); // تفريغ المبلغ
      setPayment("cash"); // الرجوع للنقدي
      setSearch(""); // تفريغ البحث
    } catch (err) { // إذا صار خطأ
      showToast((err as Error).message, true); // عرض الخطأ
    } finally { // في كل الحالات
      setSaving(false); // انتهى الحفظ
      refresh(); // تحديث الكميات والأسعار
    } // نهاية المحاولة
  }; // نهاية الدالة

  return ( // واجهة الصفحة
    <>
      <div className="pos">
        <section> {/* المنتجات */}
          <header className="page-head"><h1>البيع</h1></header>
          <form className="pos-search" onSubmit={handleSearch}>
            <label className="search"><Search size={18} aria-hidden="true" /><input ref={searchInput} type="search" aria-label="بحث" placeholder="ابحث بالاسم، أو امسح الباركود" value={search} onChange={(e) => setSearch(e.target.value)} autoFocus /></label>
          </form>
          {loading && <Skeleton />} {/* أثناء التحميل */}
          {error && <Notice text={error} action="إعادة المحاولة" onAction={retry} />} {/* خطأ التحميل */}
          {!loading && !error && matches.length === 0 && <Notice text={products.length ? "لا توجد نتائج مطابقة" : "لا توجد منتجات للبيع"} />}
          <ul className="pos-products">
            {matches.slice(0, MAX_VISIBLE).map((product) => { // سطر لكل منتج
              const inCart = cart.find((line) => line.id === product.id)?.quantity; // كميته في السلة
              return (
                <li key={product.id}>
                  <button type="button" onClick={() => addProduct(product)} disabled={product.quantity === 0}>
                    <ProductImage key={product.imageUrl} product={product} />
                    <span className="pos-name"><strong>{product.name}</strong>{product.specs && <small>{product.specs}</small>}<small>{product.quantity === 0 ? "نفد" : `المتوفر ${formatQuantity(product.quantity)} ${UNIT_NAMES[product.unit]}`}</small></span>
                    {inCart && <span className="in-cart">{inCart} في السلة</span>}
                    <b>{formatMoney(product.price)}</b>
                  </button>
                </li>
              );
            })}
          </ul>
          {matches.length > MAX_VISIBLE && <p className="pos-more">يظهر أول {MAX_VISIBLE} منتجًا. ابحث للوصول إلى الباقي.</p>}
        </section>

        <aside className="cart" ref={cartPanel} aria-label="السلة"> {/* السلة والدفع */}
          <header><h2>السلة</h2>{lines.length > 0 && <button type="button" className="button" onClick={() => changeCart(() => [])}>تفريغ</button>}</header>
          <ul className="cart-lines">
            {lines.length === 0 && <li className="cart-empty">اختر منتجًا لإضافته إلى السلة</li>}
            <AnimatePresence initial={false}>
              {lines.map(({ id, product, quantity, amount, total: lineTotal, problem }) => ( // سطر لكل منتج
                <motion.li key={id} layout="position" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: 0.2, ease: EASE }}>
                  <div className="cart-name"><span><strong>{product.name}</strong>{product.specs && <small>{product.specs}</small>}</span><b>{formatMoney(lineTotal)}</b></div>
                  <div className="cart-edit">
                    <button type="button" className="icon-button" onClick={() => step(product, 1)} aria-label={`زيادة ${product.name}`}><Plus size={17} /></button>
                    <input type="number" inputMode="decimal" min="0" step={isWhole(product) ? "1" : "0.001"} aria-label={`كمية ${product.name}`} aria-invalid={Boolean(problem)} value={quantity} onChange={(e) => setQuantity(id, e.target.value)} />
                    <button type="button" className="icon-button" onClick={() => step(product, -1)} disabled={!(amount > 1)} aria-label={`إنقاص ${product.name}`}><Minus size={17} /></button>
                    {problem ? <span className="error">{problem}</span> : <small>{UNIT_NAMES[product.unit]} × {formatMoney(product.price)}</small>}
                    <button type="button" className="icon-button" onClick={() => removeLine(id)} aria-label={`إزالة ${product.name}`} title="إزالة"><Trash2 size={17} /></button>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <form className="pay" onSubmit={handleSell} noValidate>
            {discountText === null ? ( // الخصم مغلق حتى يحتاجه الكاشير
              <button type="button" className="text-button" onClick={() => changeDiscount("percent", "")} disabled={lines.length === 0}>إضافة خصم</button>
            ) : (
              <div className="pay-discount">
                <label htmlFor="discount">الخصم</label>
                <input id="discount" type="number" inputMode="decimal" min="0" step="0.01" autoFocus value={discountText} aria-invalid={Boolean(discountError)} onChange={(e) => changeDiscount(discountKind, e.target.value)} />
                <select aria-label="نوع الخصم" value={discountKind} onChange={(e) => changeDiscount(e.target.value as "percent" | "amount", discountText)}><option value="percent">%</option><option value="amount">ريال</option></select>
                <button type="button" className="icon-button" onClick={() => changeDiscount("percent", null)} aria-label="إلغاء الخصم" title="إلغاء الخصم"><X size={17} /></button>
                {discountError ? <p className="error">{discountError}</p> : discount > 0 && <p>خصم {formatMoney(discount)} من {formatMoney(subtotal)}</p>}
              </div>
            )}
            <p className="pay-total"><span>الإجمالي<small>شامل الضريبة</small></span><strong>{formatMoney(total)} <small>ريال</small></strong></p>
            <div className="pay-ways" role="group" aria-label="طريقة الدفع"> {/* حسب اختيار العميل */}
              <button type="button" className="button" aria-pressed={payment === "cash"} onClick={() => setPayment("cash")}><Banknote size={18} aria-hidden="true" />نقدي</button>
              <button type="button" className="button" aria-pressed={payment === "card"} onClick={() => setPayment("card")}><CreditCard size={18} aria-hidden="true" />شبكة</button>
            </div>
            {payment === "cash" && ( // المبلغ المستلم والباقي
              <div className="pay-cash">
                <div className="field"><label htmlFor="received">المستلم (ريال)</label><input id="received" type="number" inputMode="decimal" min="0" step="0.01" value={received} onChange={(e) => setReceived(e.target.value)} /></div>
                <button type="button" className="button" onClick={() => setReceived(String(total))} disabled={lines.length === 0}>المبلغ كامل</button>
                {received !== "" && lines.length > 0 && <p className={change < 0 ? "error" : ""}>{change < 0 ? "ينقص" : "الباقي للعميل"} <b>{formatMoney(Math.abs(change))} ريال</b></p>}
              </div>
            )}
            <button type="submit" className="button primary" disabled={!ready || saving}>{saving && <LoaderCircle className="spin" size={18} aria-hidden="true" />}{saving ? "جاري الحفظ" : "إتمام البيع"}</button>
          </form>
        </aside>
      </div>

      {lines.length > 0 && <button type="button" className="button primary cart-jump" onClick={() => cartPanel.current?.scrollIntoView({ behavior: "smooth" })}>السلة ({lines.length}) <b>{formatMoney(total)} ريال</b></button>} {/* للجوال فقط */}
      <AnimatePresence onExitComplete={() => searchInput.current?.focus()}>{sale && <Receipt sale={sale} closeText="بيع جديد" onClose={() => setSale(null)} />}</AnimatePresence> {/* بعد إغلاق الفاتورة نجهز البحث للعميل التالي */}
    </>
  ); // نهاية الواجهة
}; // نهاية المكون

export default PosPage; // تصدير الصفحة
