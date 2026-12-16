import { ensure } from '@/lib/db';
import { listBotUpdates } from '@/lib/botUpdates';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'تحديثات البوت', description: 'آخر تحديثات M̷e̷G̷z̷: الخدمات اللي زادت واتعدلت واتحذفت.' };

// صفحة عامة لسجل تحديثات البوت المنشورة بس.
export default async function UpdatesPage() {
  await ensure().catch(() => {});
  const rows = await listBotUpdates(true).catch(() => []);
  return (
    <main className="container">
      <h1>🚀 تحديثات البوت</h1>
      <p className="muted">الخدمات اللي زادت واتعدلت واتحذفت في كل تحديث.</p>
      {!rows.length && <div className="card empty">لسه مفيش تحديثات منشورة.</div>}
      <div style={{ display: 'grid', gap: 16 }}>
        {rows.map((u) => (
          <article key={u.id} className="card">
            <h2 style={{ marginTop: 0 }}>{u.version ? `${u.version} — ` : ''}{u.title}</h2>
            <div className="muted">{new Date(u.published_at || u.created_at).toLocaleDateString('ar-EG')}</div>
            {u.description && <p>{u.description}</p>}
            {[['🆕 خدمات زادت', u.added], ['🔧 خدمات اتعدلت', u.changed], ['🗑️ خدمات اتحذفت', u.removed]].map(([label, items]) => (
              items?.length ? (
                <div key={label}>
                  <h3>{label}</h3>
                  <ul>{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
                </div>
              ) : null
            ))}
          </article>
        ))}
      </div>
    </main>
  );
}
