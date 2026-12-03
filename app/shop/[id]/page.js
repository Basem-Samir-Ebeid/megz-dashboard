import Link from 'next/link';
import ShopStore from '@/components/ShopStore';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function Store({ params }) {
  params = await params; // Next 15: params is a Promise
  if (!/^\d{17,20}$/.test(params.id)) return <div style={{ padding: 40 }}>رابط غير صالح.</div>;
  await ensure();
  const { rows } = await q('SELECT name FROM bot_guilds WHERE guild_id=$1', [params.id]);
  if (!rows[0]) return <div style={{ padding: 40 }}>المتجر مش موجود.</div>;
  const s = await getSession();
  return (
    <div style={{ maxWidth: 760, margin: '40px auto', padding: '0 16px' }}>
      <h1>🛒 متجر نقاط {rows[0].name}</h1>
      {s ? <ShopStore guildId={params.id} user={s.user.name} /> : (
        <p style={{ marginTop: 20 }}><Link className="btn primary" href={`/api/auth/login?next=/shop/${params.id}`}>سجّل دخول بديسكورد</Link></p>
      )}
    </div>
  );
}
