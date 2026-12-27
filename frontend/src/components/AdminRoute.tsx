import { Navigate, Outlet } from "react-router-dom"; // التحويل وعرض الصفحة الداخلية
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول

const AdminRoute = () => { // حارس صفحات المدير
  const { user } = useAuth(); // أخذ المستخدم
  return user?.role === "admin" ? <Outlet /> : <Navigate to="/" replace />; // المدير يدخل، والكاشير يرجع للرئيسية
}; // نهاية المكون

export default AdminRoute; // تصدير المكون
