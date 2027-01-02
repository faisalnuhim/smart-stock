import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react"; // أدوات React
import { useLocation } from "react-router-dom"; // الصفحة الحالية
import { AnimatePresence, motion } from "motion/react"; // مكتبة الحركة
import { Copy, Paperclip, RotateCcw, SendHorizontal, X, Zap } from "lucide-react"; // الأيقونات
import DraftCard from "./DraftCard"; // بطاقة التأكيد
import ImportDialog from "./ImportDialog"; // الاستيراد من إكسل
import { apiRequest } from "../services/api"; // دالة الطلبات
import { EASE } from "../constants/motion"; // منحنى الحركة
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول
import { useToast } from "../context/Toast/ToastContext"; // رسائل النجاح والخطأ
import { CHANGE_NAMES } from "../services/draft"; // أسماء التغييرات
import type { Draft } from "../types"; // نوع البطاقة

interface ChatMessage { // رسالة في المحادثة
  id: number; // رقمها
  role: "user" | "assistant"; // المدير أو المساعد
  text: string; // نصها
  estimate?: boolean; // هل فيها أرقام تقديرية
  draft?: Draft | null; // بطاقة تأكيد إن وجدت
  draftResult?: string; // ماذا فعل المدير بالبطاقة
} // نهاية الواجهة

const QUESTIONS = [ // أسئلة جاهزة، بضغطة واحدة
  "ملخص اليوم", // أهم ما حدث
  "كيف مبيعات هذا الأسبوع مقارنة بالأسبوع الماضي؟", // مقارنة
  "وش المنتجات اللي بتخلص قريب؟", // توقع النفاد
  "اكتب لي رسالة طلب للمورد", // قائمة الطلب
  "وش البضاعة الراكدة عندي؟", // ما لا يباع
  "وش أكثر منتجاتي مبيعًا هذا الشهر؟", // الأكثر مبيعًا
]; // نهاية القائمة

let nextId = 0; // عداد أرقام الرسائل

const forHistory = ({ role, text, draft, draftResult }: ChatMessage) => ({ // تجهيز الرسالة لإرسالها مع السؤال التالي
  role, // صاحبها
  content: draft ? `${text}\n(بطاقة تأكيد فيها: ${[...draft.categories.map((name) => `تصنيف ${name}`), ...draft.products.map((p) => `منتج ${p.name}`), ...draft.changes.map((c) => `${CHANGE_NAMES[c.kind]} ${c.name}`)].join("، ")}. ${draftResult ?? "لم يؤكدها المدير بعد"})` : text, // حتى يتذكر المساعد البطاقة
}); // نهاية الدالة

const RichText = ({ text }: { text: string }) => ( // عرض النص مع الكلمات المهمة بخط عريض
  <p className="chat-text">{text.replace(/^#+ /gm, "").replace(/^\* /gm, "- ").split(/\*\*(.+?)\*\*/g).map((part, index) => (index % 2 ? <strong key={index}>{part}</strong> : part))}</p>
); // نهاية المكون

const Assistant = () => { // المساعد الذكي، للمدير فقط
  const { token } = useAuth(); // أخذ التوكن
  const showToast = useToast(); // إظهار الرسائل
  const { pathname } = useLocation(); // الصفحة الحالية
  const [open, setOpen] = useState(false); // هل اللوحة مفتوحة
  const [messages, setMessages] = useState<ChatMessage[]>([]); // المحادثة، وتبقى عند التنقل بين الصفحات
  const [question, setQuestion] = useState(""); // السؤال المكتوب
  const [waiting, setWaiting] = useState(false); // هل ننتظر الجواب
  const [error, setError] = useState(""); // خطأ الخدمة
  const [importFile, setImportFile] = useState<File | null>(null); // ملف إكسل أرفقه المدير
  const chat = useRef(0); // رقم المحادثة الحالية
  const end = useRef<HTMLDivElement>(null); // آخر المحادثة
  const input = useRef<HTMLTextAreaElement>(null); // خانة السؤال
  const opener = useRef<HTMLButtonElement>(null); // الزر العائم

  useEffect(() => { if (open) input.current?.focus(); }, [open]); // عند الفتح نبدأ بالكتابة
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [messages.length, waiting, error, open]); // النزول إلى آخر رسالة

  const close = () => { // إغلاق اللوحة
    setOpen(false); // إخفاؤها
    requestAnimationFrame(() => opener.current?.focus()); // الرجوع إلى الزر
  }; // نهاية الدالة

  const ask = async (history: ChatMessage[]) => { // إرسال المحادثة وانتظار الجواب
    const current = chat.current; // المحادثة وقت السؤال
    setMessages(history); // عرض السؤال
    setError(""); // مسح الخطأ السابق
    setWaiting(true); // بدأ الانتظار
    try { // نحاول السؤال
      const answer = await apiRequest<{ text: string; estimate: boolean; draft: Draft | null }>("/assistant", token, "POST", { messages: history.slice(-12).map(forHistory) }); // إرسال آخر الرسائل
      if (current === chat.current) setMessages((list) => [...list, { id: nextId++, role: "assistant", ...answer }]); // عرض الجواب إذا لم تبدأ محادثة جديدة
    } catch (err) { // إذا صار خطأ
      if (current === chat.current) setError((err as Error).message); // عرض الخطأ
    } finally { // في كل الحالات
      if (current === chat.current) setWaiting(false); // انتهى الانتظار
    } // نهاية المحاولة
  }; // نهاية الدالة

  const send = (text: string) => { // سؤال جديد
    if (!text.trim() || waiting) return; // فارغ أو ننتظر جوابًا
    setQuestion(""); // تفريغ الخانة
    ask([...messages, { id: nextId++, role: "user", text: text.trim() }]); // إضافته للمحادثة
  }; // نهاية الدالة

  const handleImported = (summary: string) => { // بعد انتهاء استيراد ملف أرفق هنا
    setMessages((list) => [...list, { id: nextId++, role: "user", text: `أرفقت ملف إكسل: ${importFile?.name}` }, { id: nextId++, role: "assistant", text: summary }]); // إضافته للمحادثة حتى يتذكره برق
  }; // نهاية الدالة

  const reset = () => { // محادثة جديدة
    chat.current += 1; // نتجاهل أي جواب قديم
    setMessages([]); // تفريغ الرسائل
    setError(""); // مسح الخطأ
    setWaiting(false); // إلغاء الانتظار
    input.current?.focus(); // الرجوع للكتابة
  }; // نهاية الدالة

  const handleKey = (e: KeyboardEvent) => { // زر Enter يرسل، ومع Shift ينزل سطرًا
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return; // كتابة عادية
    e.preventDefault(); // منع السطر الجديد
    send(question); // إرسال السؤال
  }; // نهاية الدالة

  const copy = (text: string) => navigator.clipboard.writeText(text.replace(/\*\*/g, "")) // نسخ الجواب
    .then(() => showToast("تم النسخ")).catch(() => showToast("تعذر النسخ، حدد النص وانسخه", true)); // نتيجة النسخ

  return ( // واجهة المساعد
    <>
      {!open && <button ref={opener} className={pathname === "/pos" ? "chat-open beside-cart" : "chat-open"} onClick={() => setOpen(true)}><Zap size={20} aria-hidden="true" />برق</button>} {/* الزر العائم */}
      <AnimatePresence>
        {open && (
          <motion.aside className="chat" role="dialog" aria-label="برق، المساعد الذكي" onKeyDown={(e) => { if (e.key === "Escape") close(); }} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24, transition: { duration: 0.15 } }} transition={{ duration: 0.24, ease: EASE }}>
            <header>
              <h2>برق</h2>
              {messages.length > 0 && <button className="icon-button" onClick={reset} aria-label="محادثة جديدة" title="محادثة جديدة"><RotateCcw size={18} /></button>}
              <button className="icon-button" onClick={close} aria-label="إغلاق برق" title="إغلاق"><X size={20} /></button>
            </header>

            <div className="chat-body">
              {messages.length === 0 && ( // قبل أول سؤال
                <>
                  <p className="chat-welcome"><strong>هلا فيك! <span aria-hidden="true">👋</span></strong>أنا برق مساعدك الذكي لإدارة متجرك</p> {/* الترحيب */}
                  <p className="chat-hint">اسأل عن مبيعاتك ومخزونك، أو اطلب إضافة منتج أو تعديله أو حذفه. لن يتغير شيء قبل تأكيدك. ولإضافة منتجات كثيرة، أرفق ملف إكسل بزر المشبك.</p>
                  <ul className="chat-questions">{QUESTIONS.map((text) => <li key={text}><button onClick={() => send(text)}>{text}</button></li>)}</ul>
                </>
              )}
              <div aria-live="polite">
                {messages.map((message) => ( // كل رسالة
                  <article key={message.id} className={message.role}>
                    <RichText text={message.text} />
                    {message.draft && <DraftCard draft={message.draft} onDone={(draftResult) => { setMessages((list) => list.map((m) => (m.id === message.id ? { ...m, draftResult } : m))); input.current?.focus(); }} />}
                    {message.role === "assistant" && ( // أسفل الجواب
                      <footer>{message.estimate && <small>فيه أرقام تقديرية وليست أكيدة</small>}<button className="icon-button" onClick={() => copy(message.text)} aria-label="نسخ الجواب" title="نسخ"><Copy size={15} /></button></footer>
                    )}
                  </article>
                ))}
                {waiting && <p className="chat-waiting">يراجع بياناتك</p>} {/* أثناء الانتظار */}
              </div>
              {error && <div className="chat-error" role="alert"><p>{error}</p><button className="button" onClick={() => ask(messages)}>إعادة المحاولة</button></div>} {/* خطأ الخدمة */}
              <div ref={end} />
            </div>

            <form className="chat-form" onSubmit={(e: FormEvent) => { e.preventDefault(); send(question); }}>
              <label className="icon-button attach" title="إرفاق ملف إكسل"><Paperclip size={19} aria-hidden="true" /><input type="file" accept=".xlsx" aria-label="إرفاق ملف إكسل" disabled={waiting} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) setImportFile(file); }} /></label>
              <textarea ref={input} rows={2} maxLength={2000} aria-label="سؤالك" placeholder="اكتب سؤالك" value={question} onChange={(e) => setQuestion(e.target.value)} onKeyDown={handleKey} />
              <button type="submit" className="button primary" disabled={!question.trim() || waiting} aria-label="إرسال" title="إرسال"><SendHorizontal size={18} className="flip" /></button>
            </form>
          </motion.aside>
        )}
      </AnimatePresence>
      <AnimatePresence>{importFile && <ImportDialog key="import" file={importFile} onDone={handleImported} onClose={() => { setImportFile(null); input.current?.focus(); }} />}</AnimatePresence> {/* شاشة المراجعة */}
    </>
  ); // نهاية الواجهة
}; // نهاية المكون

export default Assistant; // تصدير المكون
