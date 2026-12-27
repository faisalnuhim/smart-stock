const Skeleton = () => ( // أسطر رمادية تظهر أثناء التحميل
  <div className="skeleton" role="status" aria-label="جاري التحميل">
    {Array.from({ length: 7 }, (_, index) => <div key={index}><i /><i /><i /></div>)}
  </div>
); // نهاية المكون

export default Skeleton; // تصدير المكون
