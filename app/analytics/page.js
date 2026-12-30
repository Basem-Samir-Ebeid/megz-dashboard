import { getSession } from '@/lib/session';
import AnalyticsPanel from '@/components/AnalyticsPanel';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'تحليلات السيرفر ودرجة الصحة — M̷e̷G̷z̷',
  description: 'نشاط ونمو وتفاعل وإشراف سيرفرك ودرجة صحة من 100 بتتحدث تلقائيًا.',
};

export default async function AnalyticsPage() {
  const s = await getSession().catch(() => null);
  const guilds = (s?.guilds || []).map((g) => ({ id: g.id, name: g.name }));
  return (
    <main className="container">
      <AnalyticsPanel guilds={guilds} />
    </main>
  );
}
