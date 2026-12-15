import { getSession } from '@/lib/session';
import { TEMPLATES, templateCounts } from '@/lib/templates';
import TemplatesCatalog from '@/components/TemplatesCatalog';
import { listCustomTemplates } from '@/lib/customTemplates';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'قوالب سيرفرات جاهزة — M̷e̷G̷z̷',
  description: 'قوالب عربية جاهزة لسيرفرك: جيمنج وكلان ببجي وستريمر ومجتمع ومذاكرة ومتجر ومجتمع إسلامي — بتتبني بالدمج من غير حذف أي حاجة موجودة.',
};

// الكتالوج عام للتصفح، والتطبيق محتاج تسجيل دخول + سيرفر بيديره المستخدم
export default async function TemplatesPage() {
  const s = await getSession().catch(() => null);
  const guilds = (s?.guilds || []).filter((g) => !g.staff).map((g) => ({ id: g.id, name: g.name }));
  const custom = await listCustomTemplates({ enabledOnly: true }).catch(() => []);
  const templates = [...TEMPLATES.map((t) => ({ ...t, counts: templateCounts(t) })), ...custom];
  return (
    <main className="container">
      <TemplatesCatalog guilds={guilds} templates={templates} />
    </main>
  );
}
