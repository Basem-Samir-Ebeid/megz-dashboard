import { COMPARE_LIST, VERIFIED_AT } from '@/lib/compare';
import { SITE_URL } from '@/lib/links';

// خريطة موقع للصفحات العامة فقط (بدون الداشبورد/الأدمن).
export default function sitemap() {
  const paths = [
    '', '/commands', '/docs', '/status', '/privacy', '/terms', '/refund', '/compare',
    ...COMPARE_LIST.map((c) => `/compare/${c.slug}`),
  ];
  return paths.map((p) => ({
    url: `${SITE_URL}${p}`,
    lastModified: new Date(VERIFIED_AT),
    changeFrequency: p.startsWith('/compare') ? 'monthly' : 'weekly',
    priority: p === '' ? 1 : p.startsWith('/compare/') ? 0.8 : 0.6,
  }));
}
