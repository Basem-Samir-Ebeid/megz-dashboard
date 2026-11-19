// دومين الموقع الفعلي من الطلب نفسه (من غير الاعتماد على APP_URL)
export function getOrigin(req) {
  const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || new URL(req.url).host).split(',')[0].trim();
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(host);
  const proto = local ? 'http' : (req.headers.get('x-forwarded-proto') || 'https').split(',')[0].trim();
  return `${proto}://${host}`;
}
