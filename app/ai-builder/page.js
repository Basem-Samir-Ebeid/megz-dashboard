import { getSession } from '@/lib/session';
import AiBuilder from '@/components/AiBuilder';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'ابني سيرفرك بالذكاء الاصطناعي — M̷e̷G̷z̷',
  description: 'اوصف سيرفرك بالمصري والذكاء الاصطناعي يقترح بنية كاملة تتبني بالدمج من غير حذف أي حاجة موجودة.',
};

export default async function AiBuilderPage() {
  const s = await getSession().catch(() => null);
  const guilds = (s?.guilds || []).filter((g) => !g.staff).map((g) => ({ id: g.id, name: g.name }));
  return (
    <main className="container">
      <AiBuilder guilds={guilds} />
      <p className="muted" style={{ marginTop: 16 }}>
        عايز بنية جاهزة من غير وصف؟ جرّب <a href="/templates">🧩 قوالب السيرفرات</a> ·
        وتابع صحة سيرفرك من <a href="/analytics">📊 التحليلات</a>
      </p>
    </main>
  );
}
