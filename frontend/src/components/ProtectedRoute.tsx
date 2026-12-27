import { Navigate, Outlet } from "react-router-dom"; // التحويل وعرض الصفحة الداخلية
import { useAuth } from "../context/Auth/AuthContext"; // بيانات الدخول

const ProtectedRoute = () => { // حارس الصفحات المحمية
  const { token } = useAuth(); // أخذ التوكن
  return token ? <Outlet /> : <Navigate to="/login" replace />; // مسجل يدخل، غير كذا يروح للدخول
}; // نهاية المكون

export default ProtectedRoute; // تصدير المكون
