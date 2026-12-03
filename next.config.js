/** @type {import('next').NextConfig} */

// هيدرز أمان قياسية لكل الروتات. الـCSP مقصود يكون عمليًا ومش بيكسر الموقع الحالي:
// سكربتات/ستايلات Next المضمّنة (unsafe-inline)، صور من أي مصدر https (أفاتارات/أيقونات ديسكورد
// من CDN وغيرها) واتصالات https عامة (ديسكورد/فونتس)، مع منع التضمين في مواقع تانية (frame-ancestors).
const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "img-src 'self' data: https:",
      "script-src 'self' 'unsafe-inline'",
      // خط Cairo بيتحمّل من Google Fonts (app/layout.js) فدومينات الخطوط مسموحة صراحة عشان متتكسرش
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "connect-src 'self' https:",
      "frame-ancestors 'self'",
    ].join('; '),
  },
];

module.exports = {
  async redirects() {
    return [{ source: '/auth/discord', destination: '/api/auth/login', permanent: false }];
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};
