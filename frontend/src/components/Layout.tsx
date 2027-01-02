import { useContext, useState } from "react"; // أدوات React
import { NavLink, Outlet, useLocation } from "react-router-dom"; // أدوات التنقل
import { AnimatePresence, motion } from "motion/react"; // مكتبة الحركة
import { ChartColumn, House, KeyRound, LayoutGrid, LogOut, Menu, ReceiptText, ShoppingCart, Tags, Users, Warehouse } from "lucide-react"; // الأيقونات
import Dialog from "./Dialog"; // النافذة، نستخدمها لقائمة الجوال
import Assistant from "./Assistant"; // المساعد الذكي
import ThemeButton from "./ThemeButton"; // زر الوضع الداكن
import PasswordForm from "./PasswordForm"; // نموذج كلمة المرور
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول
import { LiveContext } from "../context/Live/LiveContext"; // حالة الاتصال
import { EASE } from "../constants/motion"; // منحنى الحركة

const Navigation = ({ onNavigate, onPassword }: { onNavigate?: () => void; onPassword: () => void }) => { // الروابط والحساب، للقائمة الجانبية وقائمة الجوال
  const { user, logout } = useAuth(); // المستخدم ودالة الخروج
  const isAdmin = user?.role === "admin"; // هل هو مدير
  return ( // واجهة القائمة
    <>
      <nav aria-label="التنقل الرئيسي">
        <NavLink to="/" onClick={onNavigate}><House size={20} aria-hidden="true" />الرئيسية</NavLink> {/* يظهر للجميع */}
        <NavLink to="/pos" onClick={onNavigate}><ShoppingCart size={20} aria-hidden="true" />البيع</NavLink> {/* يظهر للجميع */}
        <NavLink to="/sales" onClick={onNavigate}><ReceiptText size={20} aria-hidden="true" />الفواتير</NavLink> {/* يظهر للجميع */}
        <NavLink to="/products" onClick={onNavigate}><LayoutGrid size={20} aria-hidden="true" />المنتجات</NavLink> {/* يظهر للجميع */}
        {isAdmin && <NavLink to="/stock" onClick={onNavigate}><Warehouse size={20} aria-hidden="true" />المخزون</NavLink>} {/* يظهر للمدير فقط */}
        {isAdmin && <NavLink to="/categories" onClick={onNavigate}><Tags size={20} aria-hidden="true" />التصنيفات</NavLink>} {/* يظهر للمدير فقط */}
        {isAdmin && <NavLink to="/reports" onClick={onNavigate}><ChartColumn size={20} aria-hidden="true" />التقارير</NavLink>} {/* يظهر للمدير فقط */}
        {isAdmin && <NavLink to="/users" onClick={onNavigate}><Users size={20} aria-hidden="true" />المستخدمون</NavLink>} {/* يظهر للمدير فقط */}
      </nav>
      <div className="account"> {/* المستخدم وزر الخروج */}
        <div><strong>{user?.firstName} {user?.lastName}</strong><span>{isAdmin ? "مدير" : "كاشير"}</span></div>
        <button className="icon-button" onClick={onPassword} aria-label="تغيير كلمة المرور" title="تغيير كلمة المرور"><KeyRound size={18} /></button>
        <button className="icon-button" onClick={logout} aria-label="تسجيل الخروج" title="تسجيل الخروج"><LogOut size={18} /></button>
      </div>
    </>
  ); // نهاية الواجهة
}; // نهاية المكون

const Layout = () => { // الإطار المشترك لكل الصفحات بعد الدخول
  const { user } = useAuth(); // المستخدم الحالي
  const { online } = useContext(LiveContext); // هل التحديث المباشر شغال
  const { pathname } = useLocation(); // الصفحة الحالية
  const [menuOpen, setMenuOpen] = useState(false); // هل قائمة الجوال مفتوحة
  const [passwordOpen, setPasswordOpen] = useState(false); // هل نموذج كلمة المرور مفتوح
  return ( // واجهة الإطار
    <div className="layout">
      <aside className="sidebar"><div className="sidebar-head"><p className="brand">سمارت ستوك</p><ThemeButton /></div><Navigation onPassword={() => setPasswordOpen(true)} /></aside> {/* القائمة الجانبية */}
      <div className="topbar"> {/* شريط الجوال */}
        <button className="icon-button" onClick={() => setMenuOpen(true)} aria-label="فتح القائمة"><Menu size={22} /></button>
        <p className="brand">سمارت ستوك</p>
        <ThemeButton />
      </div>
      <AnimatePresence>
        {menuOpen && <Dialog key="menu" kind="menu" title="سمارت ستوك" onClose={() => setMenuOpen(false)}><Navigation onNavigate={() => setMenuOpen(false)} onPassword={() => { setMenuOpen(false); setPasswordOpen(true); }} /></Dialog>}
        {passwordOpen && <PasswordForm key="password" onClose={() => setPasswordOpen(false)} />}
      </AnimatePresence>
      {!online && <p className="offline" role="status">انقطع الاتصال بالسيرفر، والأرقام قد تكون قديمة. نحاول الاتصال من جديد.</p>}
      <motion.main key={pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: EASE }}> {/* انتقال ناعم مع كل صفحة */}
        <Outlet /> {/* الصفحة الحالية */}
      </motion.main>
      {user?.role === "admin" && <Assistant />} {/* يظهر للمدير فقط */}
    </div>
  ); // نهاية الواجهة
}; // نهاية المكون

export default Layout; // تصدير المكون
