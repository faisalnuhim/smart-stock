import { Link } from "react-router-dom"; // روابط التنقل
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول

const HomePage = () => { // الصفحة المحمية
  const { user, logout } = useAuth(); // المستخدم ودالة الخروج
  const isAdmin = user?.role === "admin"; // هل هو مدير
  return ( // واجهة الصفحة
    <div> {/* الحاوية */}
      <h1>أهلًا {user?.firstName}</h1> {/* الترحيب بالاسم */}
      <p>صلاحيتك: {isAdmin ? "مدير" : "كاشير"}</p> {/* عرض الصلاحية */}
      {isAdmin && <p><Link to="/users">إدارة المستخدمين</Link></p>} {/* يظهر للمدير فقط */}
      {isAdmin && <p><Link to="/categories">إدارة التصنيفات</Link></p>} {/* يظهر للمدير فقط */}
      <p><Link to="/products">المنتجات</Link></p> {/* يظهر للجميع */}
      <button onClick={logout}>تسجيل الخروج</button> {/* زر الخروج */}
    </div> // نهاية الحاوية
  ); // نهاية الواجهة
}; // نهاية المكون

export default HomePage; // تصدير الصفحة
