import { SITE_URL } from '@/lib/links';

// robots.txt: الصفحات العامة مفتوحة لمحركات البحث، والداشبورد/الأدمن/الـAPI مقفولة.
export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/dashboard', '/admin', '/api', '/overlay'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
