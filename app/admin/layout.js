import './admin.css';

// غلاف لوحة تحكم المالك: هوية بصرية منفصلة تمامًا عن الموقع العام (أوبسيديان + دهبي)،
// وكل تنسيقاتها محصورة داخل .adm-shell في admin.css من غير ما تلمس globals.css المشترك.
export default function AdminLayout({ children }) {
  return <div className="adm-shell">{children}</div>;
}
