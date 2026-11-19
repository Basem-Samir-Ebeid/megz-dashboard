export const fmt = (n) => Number(n || 0).toLocaleString('en-US');

export function ago(date) {
  const s = Math.max(1, Math.floor((Date.now() - new Date(date).getTime()) / 1000));
  if (s < 60) return `من ${s} ثانية`;
  if (s < 3600) return `من ${Math.floor(s / 60)} دقيقة`;
  if (s < 86400) return `من ${Math.floor(s / 3600)} ساعة`;
  return `من ${Math.floor(s / 86400)} يوم`;
}

export function uptime(from) {
  const s = Math.floor((Date.now() - new Date(from).getTime()) / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return [d && `${d} يوم`, h && `${h} ساعة`, `${m} دقيقة`].filter(Boolean).join(' ');
}
