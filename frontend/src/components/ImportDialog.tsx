import { useCallback, useEffect, useMemo, useRef, useState } from "react"; // أدوات React
import { Download, FileSpreadsheet, ImagePlus, LoaderCircle } from "lucide-react"; // الأيقونات
import Dialog from "./Dialog"; // النافذة
import { apiRequest } from "../services/api"; // دالة الطلبات
import { categoryKey, FIELD_KEYS, FIELDS, findCategory, findColumns, findHeader, matchImages, readRows, readWorkbook, type Columns, type Field, type ImportRow, type Sheet } from "../services/excel"; // قراءة إكسل
import { formatMoney, formatQuantity } from "../services/format"; // عرض الأرقام
import { runImport, type ImportState } from "../services/runImport"; // تنفيذ الاستيراد
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول
import { UNIT_NAMES, type Category, type Product } from "../types"; // الأنواع المشتركة

const MAX_ROWS = 3000; // أكثر عدد منتجات في الملف
const SHOWN = 50; // عدد الأسطر المعروضة في كل جدول

interface Props { // ما تستقبله النافذة
  file?: File; // ملف أرفق عند برق، وبدونه نطلب اختيار ملف
  onClose: () => void; // تنفذ عند الإغلاق
  onDone?: (summary: string) => void; // تنفذ بعد الانتهاء بملخص ما حدث
} // نهاية الواجهة

const emptyState = (): ImportState => ({ results: new Map(), images: new Map() }); // لم يبدأ الاستيراد

const ImportDialog = ({ file, onClose, onDone }: Props) => { // استيراد المنتجات من إكسل: اختيار، ثم مراجعة، ثم تنفيذ
  const { token } = useAuth(); // أخذ التوكن
  const [fileName, setFileName] = useState(""); // اسم الملف
  const [sheets, setSheets] = useState<Sheet[]>([]); // أوراق الملف
  const [sheetIndex, setSheetIndex] = useState(0); // الورقة المختارة
  const [columns, setColumns] = useState<Columns>({}); // مكان كل عمود
  const [products, setProducts] = useState<Product[]>([]); // منتجات الموقع
  const [categories, setCategories] = useState<Category[]>([]); // تصنيفات الموقع
  const [fallbackCategory, setFallbackCategory] = useState(""); // تصنيف كل المنتجات إذا لا يوجد عمود
  const [renamed, setRenamed] = useState<Record<string, string>>({}); // تصحيح أسماء التصنيفات الجديدة
  const [addVat, setAddVat] = useState(false); // هل الأسعار بدون ضريبة
  const [files, setFiles] = useState<File[]>([]); // صور من الجهاز
  const [reading, setReading] = useState(false); // هل القراءة جارية
  const [error, setError] = useState(""); // رسالة الخطأ
  const [stage, setStage] = useState<"review" | "running" | "done">("review"); // المرحلة
  const [progress, setProgress] = useState(emptyState); // ما تم من الاستيراد، للعرض
  const work = useRef(emptyState()); // ما تم من الاستيراد، للتنفيذ والإكمال
  const stop = useRef(false); // هل طلب المدير الإيقاف
  const [job, setJob] = useState<{ rows: ImportRow[]; files: Map<number, File> } | null>(null); // ما ننفذه، ثابت بعد البدء

  const sheet = sheets[sheetIndex]; // الورقة الحالية
  const headerIndex = useMemo(() => (sheet ? findHeader(sheet.rows) : 0), [sheet]); // سطر العناوين
  const titles = sheet?.rows[headerIndex] ?? []; // العناوين كما في الملف

  const chooseSheet = (list: Sheet[], index: number) => { // اختيار ورقة والتعرف على أعمدتها
    setSheetIndex(index); // الورقة
    setColumns(findColumns(list[index].rows[findHeader(list[index].rows)])); // الأعمدة
    setRenamed({}); // مسح التصحيحات السابقة
  }; // نهاية الدالة

  const open = useCallback(async (chosen: File) => { // فتح ملف إكسل
    setError(""); // مسح الخطأ السابق
    setReading(true); // بدأت القراءة
    try { // نحاول القراءة
      const [list, productList, categoryList] = await Promise.all([readWorkbook(chosen), apiRequest<Product[]>("/product", token), apiRequest<Category[]>("/category", token)]); // الملف وبيانات الموقع معًا
      const best = list.map(({ rows }) => Object.keys(findColumns(rows[findHeader(rows)])).length); // عدد الأعمدة المعروفة في كل ورقة
      setProducts(productList); // منتجات الموقع
      setCategories(categoryList); // تصنيفاته
      setSheets(list); // أوراق الملف
      chooseSheet(list, best.indexOf(Math.max(...best))); // نبدأ بالورقة الأوضح
      setFileName(chosen.name); // اسم الملف
    } catch (err) { // إذا صار خطأ
      setError((err as Error).message); // عرض الخطأ
    } finally { // في كل الحالات
      setReading(false); // انتهت القراءة
    } // نهاية المحاولة
  }, [token]); // تتغير مع التوكن فقط

  const opened = useRef(false); // حتى لا نفتح الملف المرفق مرتين
  useEffect(() => { // ملف أرفق عند برق
    if (!file || opened.current) return; // لا يوجد ملف، أو فتحناه
    opened.current = true; // نتذكر
    open(file); // فتحه مباشرة
  }, [file, open]); // مرة واحدة

  useEffect(() => { // أثناء التنفيذ نحذر من إغلاق الصفحة
    if (stage !== "running") return; // لا يوجد تنفيذ
    const warn = (e: BeforeUnloadEvent) => e.preventDefault(); // تحذير المتصفح
    window.addEventListener("beforeunload", warn); // تفعيله
    return () => window.removeEventListener("beforeunload", warn); // إلغاؤه
  }, [stage]); // يعاد مع تغير المرحلة

  const rows = useMemo(() => (sheet ? readRows(sheet, { columns, headerIndex, fallbackCategory, addVat, products }) : []), [sheet, columns, headerIndex, fallbackCategory, addVat, products]); // كل المنتجات بعد فحصها
  const ready = rows.filter((row) => !row.exists && !row.problem); // الجاهزة
  const broken = rows.filter((row) => row.problem); // فيها أخطاء
  const existing = rows.filter((row) => row.exists); // موجودة من قبل
  const newCategories = [...new Map(ready.filter((row) => !findCategory(categories, row.category)).map((row) => [categoryKey(row.category), row.category]))].map(([key, name]) => ({ key, name, count: ready.filter((row) => categoryKey(row.category) === key).length })); // التصنيفات الجديدة وعدد منتجاتها
  const categoryOf = (row: ImportRow) => findCategory(categories, row.category)?.name ?? renamed[categoryKey(row.category)]?.trim() ?? newCategories.find((c) => c.key === categoryKey(row.category))?.name ?? row.category; // اسم التصنيف النهائي
  const matched = useMemo(() => matchImages(files, rows.filter((row) => !row.exists && !row.problem)), [files, rows]); // صور الجهاز ومنتجاتها
  const missing = (["name", "price"] as Field[]).filter((field) => columns[field] === undefined); // أعمدة لا نستغني عنها
  const noCategory = columns.category === undefined && !fallbackCategory.trim(); // لا يوجد تصنيف
  const badName = newCategories.some(({ key }) => renamed[key] !== undefined && !renamed[key].trim()); // تصنيف جديد حذف اسمه
  const withLinks = ready.filter((row) => row.imageUrl && !matched.images.has(row.line)).length; // منتجات صورها من رابط
  const blocked = missing.length > 0 || noCategory || badName || ready.length === 0 || rows.length > MAX_ROWS; // هل نمنع البدء

  const start = async (current: { rows: ImportRow[]; files: Map<number, File> }) => { // بدء الاستيراد أو إكماله
    stop.current = false; // لم يطلب الإيقاف
    setError(""); // مسح الخطأ
    setStage("running"); // بدأ التنفيذ
    try { // نحاول التنفيذ
      await runImport({ ...current, state: work.current, token, stopped: () => stop.current, onProgress: () => setProgress({ results: new Map(work.current.results), images: new Map(work.current.images) }) }); // إضافة المنتجات والصور
    } catch (err) { // انقطع الاتصال
      setError(`${(err as Error).message}. ما أضيف محفوظ، واضغط «إكمال» لتكمل الباقي`); // نوضح أنه يقدر يكمل
    } // نهاية المحاولة
    setStage("done"); // انتهى أو توقف
  }; // نهاية الدالة

  const handleStart = () => { // عند الضغط على إضافة
    const next = { rows: ready.map((row) => ({ ...row, category: categoryOf(row) })), files: matched.images }; // نثبت ما راجعه المدير
    work.current = emptyState(); // بداية جديدة
    setProgress(emptyState()); // تصفير العرض
    setJob(next); // حفظه
    start(next); // البدء
  }; // نهاية الدالة

  const results = [...progress.results]; // نتائج المنتجات حتى الآن
  const count = (status: string) => results.filter(([, result]) => result.status === status).length; // عدد كل نتيجة
  const imageJobs = job?.rows.filter((row) => (job.files.has(row.line) || row.imageUrl) && (progress.results.get(row.line)?.status ?? "added") === "added").length ?? 0; // عدد الصور المطلوبة
  const imageResults = [...progress.images]; // نتائج الصور
  const failedImages = imageResults.filter(([, message]) => message); // الصور التي فشلت
  const failedRows = results.filter(([, result]) => result.status === "error"); // المنتجات التي رفضها السيرفر
  const total = (job?.rows.length ?? 0) + imageJobs; // كل العمل
  const finishedWork = results.length + imageResults.length; // ما انتهى منه
  const complete = finishedWork >= total; // هل انتهى كل شيء
  const nameOf = (line: number) => { const row = job?.rows.find((r) => r.line === line); return row ? [row.name, row.specs].filter(Boolean).join("، ") : ""; }; // اسم منتج من رقم سطره

  const handleClose = () => { // إغلاق النافذة
    if (stage === "running") return; // نمنع الإغلاق أثناء التنفيذ
    if (job && onDone) onDone([ // ملخص لمحادثة برق
      `انتهى استيراد الملف «${fileName}»: أُضيف ${count("added")} منتج.`, // المضاف
      ...(existing.length + count("exists") > 0 ? [`${existing.length + count("exists")} موجودة من قبل ولم تتغير.`] : []), // الموجود
      ...(broken.length + failedRows.length > 0 ? [`${broken.length + failedRows.length} فيها أخطاء ولم تُضف.`] : []), // الأخطاء
      ...(failedImages.length > 0 ? [`${failedImages.length} بدون صور لأن جلبها لم ينجح.`] : []), // الصور
      ...(complete ? [] : ["توقف الاستيراد قبل أن يكتمل."]), // لم يكتمل
    ].join("\n")); // كل معلومة في سطر
    onClose(); // إغلاقها
  }; // نهاية الدالة

  const problemList = (items: { line: number; name: string; text: string }[]) => ( // قائمة أسطر فيها ملاحظات
    <ul className="import-problems">
      {items.slice(0, SHOWN).map(({ line, name, text }) => <li key={line}><span>السطر {line}</span><strong>{name || "بدون اسم"}</strong><small>{text}</small></li>)}
      {items.length > SHOWN && <li><small>و {items.length - SHOWN} أخرى</small></li>}
    </ul>
  ); // نهاية القائمة

  return ( // واجهة النافذة
    <Dialog kind="import" title="استيراد من إكسل" onClose={handleClose}>
      <div className="import-body">
        {!sheet && ( // قبل اختيار الملف
          <div className="import-start">
            <p>اختر ملف إكسل فيه منتج في كل سطر. سنعرض لك المنتجات والتصنيفات للمراجعة، ولن يُحفظ شيء قبل تأكيدك.</p>
            <label className="button primary file-button">{reading ? <LoaderCircle className="spin" size={18} aria-hidden="true" /> : <FileSpreadsheet size={18} aria-hidden="true" />}{reading ? "جاري القراءة" : "اختيار ملف إكسل"}<input type="file" accept=".xlsx" disabled={reading} onChange={(e) => { const chosen = e.target.files?.[0]; e.target.value = ""; if (chosen) open(chosen); }} /></label>
            <a className="button" href="/smart-stock-template.xlsx" download="نموذج المنتجات.xlsx"><Download size={18} aria-hidden="true" />تحميل نموذج جاهز</a>
            {error && <p className="error" role="alert">{error}</p>} {/* خطأ القراءة */}
          </div>
        )}

        {sheet && stage === "review" && ( // المراجعة
          <>
            <p className="import-summary"><strong>{fileName}</strong><span><b>{ready.length}</b> جاهزة للإضافة</span>{existing.length > 0 && <span><b>{existing.length}</b> موجودة من قبل</span>}{broken.length > 0 && <span className="error"><b>{broken.length}</b> فيها أخطاء</span>}</p>
            {rows.length > MAX_ROWS && <p className="error" role="alert">الملف فيه {rows.length} منتج، والحد {MAX_ROWS}. قسّمه إلى ملفين.</p>}
            {sheets.length > 1 && <label className="import-sheet">الورقة<select value={sheetIndex} onChange={(e) => chooseSheet(sheets, Number(e.target.value))}>{sheets.map(({ name }, index) => <option key={index} value={index}>{name}</option>)}</select></label>}

            <details open={missing.length > 0 || columns.category === undefined || columns.cost === undefined}> {/* تفتح وحدها إذا نقص عمود مهم */}
              <summary>مطابقة الأعمدة</summary>
              <div className="import-columns">
                {FIELD_KEYS.map((field) => ( // كل عمود عندنا وما يقابله في الملف
                  <label key={field} className={missing.includes(field) ? "missing" : ""}>{FIELDS[field].label}{["name", "price", "category"].includes(field) && " *"}
                    <select value={columns[field] ?? ""} onChange={(e) => setColumns((current) => ({ ...Object.fromEntries(Object.entries(current).filter(([, index]) => String(index) !== e.target.value)), [field]: e.target.value === "" ? undefined : Number(e.target.value) }))}>
                      <option value="">غير موجود</option>
                      {titles.map((title, index) => title !== null && <option key={index} value={index}>{String(title)}</option>)}
                    </select>
                  </label>
                ))}
              </div>
            </details>
            {missing.length > 0 && <p className="error" role="alert">اختر عمود {missing.map((field) => FIELDS[field].label).join(" وعمود ")}.</p>}
            {columns.category === undefined && <label className="import-sheet">لا يوجد عمود تصنيف. ضع كل المنتجات في تصنيف<input list="category-names" maxLength={50} value={fallbackCategory} onChange={(e) => setFallbackCategory(e.target.value)} /><datalist id="category-names">{categories.map(({ id, name }) => <option key={id} value={name} />)}</datalist></label>}
            {columns.cost === undefined && missing.length === 0 && <p className="import-note">لا يوجد عمود لسعر الشراء، وسيُحفظ صفرًا. سيظهر الربح في التقارير أعلى من الحقيقي حتى تكتبه.</p>}
            <label className="import-check"><input type="checkbox" checked={addVat} onChange={(e) => setAddVat(e.target.checked)} />الأسعار في الملف بدون ضريبة، أضف 15% إلى سعري الشراء والبيع</label>

            {missing.length === 0 && newCategories.length > 0 && ( // التصنيفات الجديدة
              <section>
                <h3>تصنيفات جديدة <small>{newCategories.length}</small></h3>
                <p className="import-note">صحّح الاسم إذا كان فيه خطأ. وإذا كتبت اسم تصنيف موجود، تدخل المنتجات فيه.</p>
                <div className="import-columns">{newCategories.map(({ key, name, count: size }) => <label key={key}>{size} منتج<input maxLength={50} aria-label={`اسم التصنيف ${name}`} value={renamed[key] ?? name} aria-invalid={renamed[key] !== undefined && !renamed[key].trim()} onChange={(e) => setRenamed((current) => ({ ...current, [key]: e.target.value }))} /></label>)}</div>
              </section>
            )}

            {missing.length === 0 && ready.length > 0 && ( // الصور
              <section>
                <h3>الصور <small>اختياري</small></h3>
                <p className="import-note">{withLinks > 0 ? `${withLinks} منتج صورته من الرابط. ` : ""}ولإضافة صور من جهازك، سمِّ كل صورة باسم المنتج أو باركوده، ثم اخترها كلها مرة واحدة.</p>
                <label className="button file-button"><ImagePlus size={18} aria-hidden="true" />{files.length > 0 ? "تغيير الصور" : "اختيار صور من الجهاز"}<input type="file" accept="image/*" multiple onChange={(e) => { const chosen = [...(e.target.files ?? [])]; e.target.value = ""; if (chosen.length > 0) setFiles(chosen); }} /></label>
                {files.length > 0 && <p className="import-note">{matched.images.size} منتج وجد صورته.{matched.unused.length > 0 && ` صور لم نعرف منتجها: ${matched.unused.slice(0, 10).map(({ name }) => name).join("، ")}${matched.unused.length > 10 ? " وغيرها" : ""}`}</p>}
              </section>
            )}

            {missing.length === 0 && broken.length > 0 && <section><h3>فيها أخطاء ولن تُضاف</h3><p className="import-note">صحّحها في إكسل وارفع الملف مرة ثانية. لن تتكرر المنتجات التي أضيفت.</p>{problemList(broken.map(({ line, name, problem }) => ({ line, name, text: problem })))}</section>}

            {missing.length === 0 && ready.length > 0 && ( // المنتجات الجاهزة
              <section>
                <h3>جاهزة للإضافة <small>{ready.length}</small></h3>
                <div className="import-table">
                  <table className="plain">
                    <thead><tr><th>المنتج</th><th>التصنيف</th><th>الشراء</th><th>البيع</th><th>الكمية</th></tr></thead>
                    <tbody>{ready.slice(0, SHOWN).map((row) => <tr key={row.line}><td><strong>{row.name}</strong>{row.specs && <small>{row.specs}</small>}</td><td>{categoryOf(row)}</td><td>{formatMoney(row.cost)}</td><td>{formatMoney(row.price)}</td><td>{formatQuantity(row.quantity)} {UNIT_NAMES[row.unit]}</td></tr>)}</tbody>
                  </table>
                </div>
                {ready.length > SHOWN && <p className="import-note">يظهر أول {SHOWN} منتجًا، وستُضاف كلها.</p>}
              </section>
            )}
          </>
        )}

        {stage !== "review" && ( // التنفيذ ونتيجته
          <div aria-live="polite">
            <p className="import-progress"><strong>{stage === "running" ? (results.length < (job?.rows.length ?? 0) ? "جاري إضافة المنتجات" : "جاري إضافة الصور") : complete ? "اكتمل الاستيراد" : "توقف الاستيراد"}</strong><span>{results.length} من {job?.rows.length} منتج{imageJobs > 0 && `، ${imageResults.length} من ${imageJobs} صورة`}</span></p>
            <progress max={Math.max(total, 1)} value={finishedWork} aria-label="تقدم الاستيراد" />
            {error && <p className="error" role="alert">{error}</p>} {/* انقطاع الاتصال */}
            {stage === "done" && ( // النتيجة
              <>
                <p className="import-summary"><span><b>{count("added")}</b> منتج أُضيف</span>{existing.length + count("exists") > 0 && <span><b>{existing.length + count("exists")}</b> موجودة من قبل ولم تتغير</span>}{imageJobs > 0 && <span><b>{imageResults.length - failedImages.length}</b> صورة أُضيفت</span>}</p>
                {failedRows.length > 0 && <section><h3>منتجات لم تُضف</h3>{problemList(failedRows.map(([line, { message }]) => ({ line, name: nameOf(line), text: message })))}</section>}
                {failedImages.length > 0 && <section><h3>منتجات أُضيفت بدون صور</h3><p className="import-note">أضف صورها من صفحة المنتجات.</p>{problemList(failedImages.map(([line, text]) => ({ line, name: nameOf(line), text })))}</section>}
                {broken.length > 0 && <p className="import-note">{broken.length} سطر في الملف فيه أخطاء ولم يُضف.</p>}
              </>
            )}
          </div>
        )}
      </div>

      {sheet && ( // أزرار الأسفل
        <footer>
          {stage === "review" && <button type="button" className="button primary" disabled={blocked} onClick={handleStart}>{ready.length > 0 ? `إضافة ${ready.length} منتج` : "لا توجد منتجات جديدة"}</button>}
          {stage === "review" && <button type="button" className="button" onClick={() => { setSheets([]); setFiles([]); setFallbackCategory(""); setAddVat(false); }}>ملف آخر</button>}
          {stage === "running" && <button type="button" className="button" onClick={() => { stop.current = true; }}>إيقاف</button>}
          {stage === "done" && !complete && <button type="button" className="button primary" onClick={() => job && start(job)}>إكمال</button>}
          {stage === "done" && <button type="button" className={complete ? "button primary" : "button"} onClick={handleClose}>إغلاق</button>}
        </footer>
      )}
    </Dialog>
  ); // نهاية الواجهة
}; // نهاية المكون

export default ImportDialog; // تصدير المكون
