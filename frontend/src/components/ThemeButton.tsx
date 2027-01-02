import { Moon, Sun } from "lucide-react"; // الأيقونات
import { toggleTheme } from "../services/theme"; // دالة التبديل

const ThemeButton = () => ( // زر الوضع الداكن، والأيقونة المناسبة تظهر من index.css
  <button type="button" className="icon-button theme-button" onClick={(e) => toggleTheme(e.currentTarget)} aria-label="تبديل الوضع الداكن والفاتح" title="تبديل الوضع الداكن والفاتح">
    <Moon size={20} aria-hidden="true" /><Sun size={20} aria-hidden="true" />
  </button>
); // نهاية المكون

export default ThemeButton; // تصدير المكون
