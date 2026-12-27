import { Link, useNavigate } from "react-router-dom"; // أدوات التنقل
import { motion } from "motion/react"; // مكتبة الحركة
import { ChevronLeft, LayoutGrid, ReceiptText, ShoppingCart } from "lucide-react"; // الأيقونات
import AdminHome from "../components/AdminHome"; // حالة المحل للمدير
import { rowMotion } from "../constants/motion"; // حركة الصفوف
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول

const CASHIER_LINKS = [ // صفحات الكاشير
  { to: "/pos", Icon: ShoppingCart, name: "البيع", text: "بيع جديد وطباعة الفاتورة" }, // شاشة البيع
  { to: "/sales", Icon: ReceiptText, name: "الفواتير", text: "فواتيرك وإرجاع المنتجات" }, // الفواتير
  { to: "/products", Icon: LayoutGrid, name: "المنتجات", text: "البحث عن الأسعار والكميات" }, // المنتجات
]; // نهاية القائمة

const HomePage = () => { // الصفحة الرئيسية: أرقام اليوم للمدير، وروابط سريعة للكاشير
  const { user } = useAuth(); // المستخدم الحالي
  const navigate = useNavigate(); // الانتقال بين الصفحات
  const isAdmin = user?.role === "admin"; // هل هو مدير

  return ( // واجهة الصفحة
    <div className={isAdmin ? "home" : "narrow"}> {/* الحاوية */}
      <header className="page-head">
        <h1>أهلًا {user?.firstName}</h1><span>{isAdmin ? "مدير" : "كاشير"}</span>
        {isAdmin && <button className="button primary" onClick={() => navigate("/pos")}><ShoppingCart size={18} aria-hidden="true" />بيع جديد</button>}
      </header>
      {isAdmin && <AdminHome />}
      {!isAdmin && ( // الكاشير يرى شاشة أبسط
        <ul className="home-links">
          {CASHIER_LINKS.map(({ to, Icon, name, text }, index) => ( // سطر لكل صفحة
            <motion.li key={to} {...rowMotion(index, false)}>
              <Link to={to}><Icon size={24} strokeWidth={1.75} aria-hidden="true" /><span><strong>{name}</strong><small>{text}</small></span><ChevronLeft size={20} aria-hidden="true" /></Link>
            </motion.li>
          ))}
        </ul>
      )}
    </div> // نهاية الحاوية
  ); // نهاية الواجهة
}; // نهاية المكون

export default HomePage; // تصدير الصفحة
