import { BrowserRouter, Routes, Route } from "react-router-dom"; // أدوات التنقل
import { MotionConfig } from "motion/react"; // إعداد مكتبة الحركة
import AuthProvider from "./context/Auth/AuthProvider"; // مزود بيانات الدخول
import LiveProvider from "./context/Live/LiveProvider"; // مزود التحديث المباشر
import ToastProvider from "./context/Toast/ToastProvider"; // مزود رسائل النجاح والخطأ
import ProtectedRoute from "./components/ProtectedRoute"; // حارس الصفحات
import AdminRoute from "./components/AdminRoute"; // حارس صفحات المدير
import Layout from "./components/Layout"; // القائمة الجانبية المشتركة
import LoginPage from "./pages/LoginPage"; // صفحة الدخول
import HomePage from "./pages/HomePage"; // الصفحة الرئيسية
import UsersPage from "./pages/UsersPage"; // صفحة المستخدمين
import CategoriesPage from "./pages/CategoriesPage"; // صفحة التصنيفات
import ProductsPage from "./pages/ProductsPage"; // صفحة المنتجات
import PosPage from "./pages/PosPage"; // شاشة البيع
import SalesPage from "./pages/SalesPage"; // سجل الفواتير
import StockPage from "./pages/StockPage"; // صفحة المخزون
import ReportsPage from "./pages/ReportsPage"; // صفحة التقارير

const App = () => ( // المكون الرئيسي
  <AuthProvider> {/* كل التطبيق يقدر يوصل للتوكن */}
    <LiveProvider> {/* التغييرات تصل لكل الأجهزة فورًا */}
      <MotionConfig reducedMotion="user"> {/* تقليل الحركة لمن أوقفها في جهازه */}
        <ToastProvider> {/* كل الصفحات تقدر تعرض رسالة */}
          <BrowserRouter> {/* تفعيل التنقل */}
            <Routes> {/* قائمة المسارات */}
              <Route path="/login" element={<LoginPage />} /> {/* مسار الدخول */}
              <Route element={<ProtectedRoute />}> {/* مسارات محمية */}
                <Route element={<Layout />}> {/* القائمة الجانبية حول كل الصفحات */}
                  <Route path="/" element={<HomePage />} /> {/* الرئيسية */}
                  <Route path="/pos" element={<PosPage />} /> {/* البيع، للمدير والكاشير */}
                  <Route path="/sales" element={<SalesPage />} /> {/* الفواتير، للمدير والكاشير */}
                  <Route path="/products" element={<ProductsPage />} /> {/* المنتجات، للمدير والكاشير */}
                  <Route element={<AdminRoute />}> {/* مسارات المدير فقط */}
                    <Route path="/stock" element={<StockPage />} /> {/* المخزون */}
                    <Route path="/reports" element={<ReportsPage />} /> {/* التقارير */}
                    <Route path="/users" element={<UsersPage />} /> {/* المستخدمون */}
                    <Route path="/categories" element={<CategoriesPage />} /> {/* التصنيفات */}
                  </Route> {/* نهاية مسارات المدير */}
                </Route> {/* نهاية القائمة الجانبية */}
              </Route> {/* نهاية المحمية */}
            </Routes> {/* نهاية المسارات */}
          </BrowserRouter> {/* نهاية التنقل */}
        </ToastProvider> {/* نهاية الرسائل */}
      </MotionConfig> {/* نهاية إعداد الحركة */}
    </LiveProvider> {/* نهاية التحديث المباشر */}
  </AuthProvider> // نهاية المزود
); // نهاية المكون

export default App; // تصدير التطبيق
