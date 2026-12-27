import { createContext, useContext } from "react"; // أدوات الـ Context

type ShowToast = (text: string, isError?: boolean) => void; // دالة إظهار رسالة نجاح أو خطأ

export const ToastContext = createContext<ShowToast>(() => {}); // إنشاء الـ Context

export const useToast = () => useContext(ToastContext); // اختصار لاستخدام الـ Context
