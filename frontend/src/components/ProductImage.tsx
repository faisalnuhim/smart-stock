import { useState } from "react"; // الحالة
import { Box, Package, Ruler, Weight } from "lucide-react"; // الأيقونات
import { BASE_URL } from "../constants/baseUrl"; // رابط الباك اند
import type { Product } from "../types"; // نوع المنتج

const UNIT_ICONS = { piece: Package, box: Box, kg: Weight, meter: Ruler }; // أيقونة لكل وحدة بيع

const ProductImage = ({ product, onOpen }: { product: Product; onOpen?: () => void }) => { // صورة المنتج في الجدول
  const [failed, setFailed] = useState(false); // هل تعذر تحميل الصورة
  const Icon = UNIT_ICONS[product.unit]; // الأيقونة البديلة

  if (!product.imageUrl || failed) return <span className="thumb"><Icon size={22} strokeWidth={1.5} aria-hidden="true" /></span>; // بديل هادئ حسب وحدة البيع
  const image = <img src={`${BASE_URL}${product.imageUrl}`} alt="" loading="lazy" onError={() => setFailed(true)} />; // الصورة
  if (!onOpen) return <span className="thumb">{image}</span>; // بدون تكبير، في شاشة البيع
  return ( // الصورة كزر للتكبير
    <button className="thumb" onClick={onOpen} aria-label={`تكبير صورة ${product.name}`}>
      {image}
    </button>
  ); // نهاية العرض
}; // نهاية المكون

export default ProductImage; // تصدير المكون
