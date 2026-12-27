declare global { // تعديل على الأنواع العامة
  namespace Express { // أنواع Express
    interface Request { // نوع الطلب
      user?: any; // نضيف له خاصية المستخدم
    } // نهاية الواجهة
  } // نهاية النطاق
} // نهاية التعديل

export {}; // يخلي الملف وحدة (module)
