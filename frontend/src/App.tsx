import { BrowserRouter, Routes, Route } from "react-router-dom"; // أدوات التنقل
import AuthProvider from "./context/Auth/AuthProvider"; // مزود بيانات الدخول
import ProtectedRoute from "./components/ProtectedRoute"; // حارس الصفحات
import AdminRoute from "./components/AdminRoute"; // حارس صفحات المدير
import LoginPage from "./pages/LoginPage"; // صفحة الدخول
import HomePage from "./pages/HomePage"; // الصفحة الرئيسية
import UsersPage from "./pages/UsersPage"; // صفحة المستخدمين
import CategoriesPage from "./pages/CategoriesPage"; // صفحة التصنيفات
import ProductsPage from "./pages/ProductsPage"; // صفحة المنتجات

const App = () => ( // المكون الرئيسي
  <AuthProvider> {/* كل التطبيق يقدر يوصل للتوكن */}
    <BrowserRouter> {/* تفعيل التنقل */}
      <Routes> {/* قائمة المسارات */}
        <Route path="/login" element={<LoginPage />} /> {/* مسار الدخول */}
        <Route element={<ProtectedRoute />}> {/* مسارات محمية */}
          <Route path="/" element={<HomePage />} /> {/* الرئيسية */}
          <Route path="/products" element={<ProductsPage />} /> {/* المنتجات، للمدير والكاشير */}
          <Route element={<AdminRoute />}> {/* مسارات المدير فقط */}
            <Route path="/users" element={<UsersPage />} /> {/* المستخدمون */}
            <Route path="/categories" element={<CategoriesPage />} /> {/* التصنيفات */}
          </Route> {/* نهاية مسارات المدير */}
        </Route> {/* نهاية المحمية */}
      </Routes> {/* نهاية المسارات */}
    </BrowserRouter> {/* نهاية التنقل */}
  </AuthProvider> // نهاية المزود
); // نهاية المكون

export default App; // تصدير التطبيق
