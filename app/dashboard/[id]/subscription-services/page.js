import { Card as AxCard } from '@astryxdesign/core/Card';
import { Button as AxButton } from '@astryxdesign/core/Button';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getSession } from '@/lib/session';
import { getPlatform, getSub, isPremium, allowed } from '@/lib/platform';
import { SVC } from '@/lib/schema';

export const dynamic = 'force-dynamic';

// 👑 خدمات الاشتراك: صفحة مستقلة من السايد بار (اتنقلت من تاب جوه إدارة الاشتراكات)
export default async function SubscriptionServices({ params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  const me = s.guilds.find((g) => g.id === params.id);
  if (!me) redirect('/dashboard');
  const [p, sub] = await Promise.all([getPlatform(), getSub(params.id)]);
  const base = `/dashboard/${params.id}`;
  const services = Object.entries(SVC)
    .filter(([key, v]) => isPremium(p, key) && !v.soon && (!v.only || v.only.includes(params.id)))
    .map(([key, v]) => ({ key, icon: v.icon, title: v.title, desc: v.desc, locked: !allowed(p, sub, key) }));

  return (
    <>
      <h1>👑 خدمات الاشتراك</h1>
      <p className="muted" style={{ margin: '4px 0 22px' }}>
        الخدمات المميزة اللي بيفتحها اشتراك سيرفرك. إدارة الاشتراك نفسه وسجل المدفوعات من قائمة البروفايل فوق.
      </p>
      {!services.length ? (
        <AxCard className="card empty"><p>مفيش خدمات اشتراك متاحة حاليًا.</p></AxCard>
      ) : (
        <div className="grid g3">
          {services.map((sv) => (
            <AxCard key={sv.key} className="card" style={{ padding: 18 }}>
              <h3 style={{ margin: '0 0 6px' }}>{sv.icon} {sv.title} 👑</h3>
              <p className="muted" style={{ margin: '0 0 14px' }}>{sv.desc}</p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <AxButton href={`${base}/s/${sv.key}`} label="افتح الخدمة" variant="primary" size="sm" style={{ minHeight: 40 }} />
                {sv.locked
                  ? <><span className="badge amber">🔒 للمشتركين</span><AxButton href={`${base}/subscription`} label="اشترك" variant="secondary" size="sm" style={{ minHeight: 40 }} /></>
                  : <span className="badge green">مفتوحة باشتراكك ✅</span>}
              </div>
            </AxCard>
          ))}
        </div>
      )}
    </>
  );
}
