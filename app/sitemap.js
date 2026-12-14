import { COMPARE_LIST, VERIFIED_AT } from '@/lib/compare';
import { FEATURE_LIST } from '@/lib/features';
import { SITE_URL } from '@/lib/links';

// خريطة موقع للصفحات العامة فقط (بدون الداشبورد/الأدمن).
export default function sitemap() {
  const paths = [
    '', '/commands', '/docs', '/status', '/privacy', '/terms', '/refund', '/compare', '/features', '/best-discord-bots',
    ...COMPARE_LIST.map((c) => `/compare/${c.slug}`),
    ...FEATURE_LIST.map((f) => `/features/${f.slug}`),
  ];
  return paths.map((p) => ({
    url: `${SITE_URL}${p}`,
    lastModified: new Date(VERIFIED_AT),
    changeFrequency: (p.startsWith('/compare') || p.startsWith('/features') || p === '/best-discord-bots') ? 'monthly' : 'weekly',
    priority: p === '' ? 1 : (p.startsWith('/compare/') || p.startsWith('/features/') || p === '/best-discord-bots') ? 0.8 : 0.6,
  }));
}
