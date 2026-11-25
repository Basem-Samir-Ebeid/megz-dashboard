// انتقال ناعم بين الصفحات: الـ template بيتعمل له remount مع كل تنقل
export default function Template({ children }) {
  return <div className="page-in">{children}</div>;
}
