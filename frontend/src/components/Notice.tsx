interface Props { // ما يستقبله المكون
  text: string; // النص
  action?: string; // نص الزر
  onAction?: () => void; // تنفذ عند الضغط على الزر
} // نهاية الواجهة

const Notice = ({ text, action, onAction }: Props) => ( // رسالة مكان القائمة: خطأ تحميل أو قائمة فارغة
  <div className="notice" role="status">
    <p>{text}</p>
    {action && <button className="button" onClick={onAction}>{action}</button>}
  </div>
); // نهاية المكون

export default Notice; // تصدير المكون
