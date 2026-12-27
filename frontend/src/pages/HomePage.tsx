import { Link } from "react-router-dom"; // روابط التنقل
import { motion } from "motion/react"; // مكتبة الحركة
import { ChartColumn, ChevronLeft, LayoutGrid, ReceiptText, ShoppingCart, Tags, Users, Warehouse } from "lucide-react"; // الأيقونات
import { rowMotion } from "../constants/motion"; // حركة الصفوف
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول

const HomePage = () => { // الصفحة المحمية
  const { user } = useAuth(); // المستخدم الحالي
  const isAdmin = user?.role === "admin"; // هل هو مدير
  const links = [ // الصفحات المتاحة
    { to: "/pos", Icon: ShoppingCart, name: "البيع", text: "بيع جديد وطباعة الفاتورة" }, // تظهر للجميع
    { to: "/sales", Icon: ReceiptText, name: "الفواتير", text: isAdmin ? "عمليات البيع والإرجاع" : "فواتيرك وإرجاع المنتجات" }, // تظهر للجميع
    { to: "/products", Icon: LayoutGrid, name: "المنتجات", text: isAdmin ? "الأسعار والكميات، والإضافة والتعديل" : "البحث عن الأسعار والكميات" }, // تظهر للجميع
    ...(isAdmin ? [ // تظهر للمدير فقط
      { to: "/stock", Icon: Warehouse, name: "المخزون", text: "إضافة البضاعة وتصحيح الكميات" }, // إدارة المخزون
      { to: "/categories", Icon: Tags, name: "التصنيفات", text: "أقسام المنتجات" }, // إدارة التصنيفات
      { to: "/reports", Icon: ChartColumn, name: "التقارير", text: "المبيعات والأرباح لأي فترة" }, // التقارير
      { to: "/users", Icon: Users, name: "المستخدمون", text: "حسابات المديرين والكاشير" }, // إدارة المستخدمين
    ] : []), // نهاية روابط المدير
  ]; // نهاية القائمة

  return ( // واجهة الصفحة
    <div className="narrow"> {/* الحاوية */}
      <header className="page-head"><h1>أهلًا {user?.firstName}</h1><span>{isAdmin ? "مدير" : "كاشير"}</span></header> {/* الترحيب والصلاحية */}
      <ul className="home-links">
        {links.map(({ to, Icon, name, text }, index) => ( // سطر لكل صفحة
          <motion.li key={to} {...rowMotion(index, false)}>
            <Link to={to}><Icon size={24} strokeWidth={1.75} aria-hidden="true" /><span><strong>{name}</strong><small>{text}</small></span><ChevronLeft size={20} aria-hidden="true" /></Link>
          </motion.li>
        ))}
      </ul>
    </div> // نهاية الحاوية
  ); // نهاية الواجهة
}; // نهاية المكون

export default HomePage; // تصدير الصفحة
