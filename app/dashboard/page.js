import Link from 'next/link';
import { redirect } from 'next/navigation';
import Topbar from '@/components/Topbar';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { iconUrl } from '@/lib/discord';
import { isOwner } from '@/lib/platform';
import { getLang } from '@/lib/lang';
import { tr } from '@/lib/en';

export const dynamic = 'force-dynamic';

export default async function Servers() {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  await ensure();
  const ids = s.guilds.map((g) => g.id);
  const [{ rows: botRows }, { rows: subRows }] = await Promise.all([
    q('SELECT guild_id, member_count FROM bot_guilds WHERE guild_id = ANY($1::text[])', [ids]).catch(() => ({ rows: [] })),
    q(`SELECT s.guild_id, s.expires_at, p.name AS plan_name
       FROM subscriptions s LEFT JOIN plans p ON p.id = s.plan_id
       WHERE s.guild_id = ANY($1::text[]) ORDER BY s.expires_at DESC`, [ids]).catch(() => ({ rows: [] })),
  ]);
  const bot = new Map(botRows.map((r) => [r.guild_id, r]));
  const subs = new Map();
  for (const r of subRows) if (!subs.has(r.guild_id)) subs.set(r.guild_id, r);
  const list = [...s.guilds].sort((a, b) => Number(bot.has(b.id)) - Number(bot.has(a.id)));
  const lang = await getLang();
  const t = (x) => tr(lang, x);
  const n = list.length;
  const withBot = list.filter((g) => bot.has(g.id)).length;
  const now = Date.now();
  const premium = list.filter((g) => {
    const sub = subs.get(g.id);
    return sub && new Date(sub.expires_at).getTime() > now;
  }).length;
  const countWord = n === 1 ? 'سيرفر' : n === 2 ? 'سيرفران' : n <= 10 ? 'سيرفرات' : 'سيرفر';
  const fmt = (v) => new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-US').format(v);

  return (
    <>
      <Topbar user={s.user} owner={isOwner(s.user.id)} />
      <main className="container">
        <section className="srv">
          <header className="srv-head">
            <div className="srv-head-main">
              <div className="srv-title-row">
                <h1>{t('سيرفراتك')}</h1>
                {n > 0 && <span className="srv-count">{fmt(n)} {t(countWord)}</span>}
              </div>
              <p className="srv-sub">{t('السيرفرات اللي عندك فيها صلاحية «إدارة السيرفر».')}</p>
              {n > 0 && (
                <p className="srv-stats">
                  <span><b>{fmt(withBot)}</b> {t('البوت موجود')}</span>
                  <i aria-hidden="true" />
                  <span><b>{fmt(premium)}</b> {t('اشتراك نشط')}</span>
                  <i aria-hidden="true" />
                  <span><b>{fmt(n - withBot)}</b> {t('بانتظار الإضافة')}</span>
                </p>
              )}
            </div>
            <Link href="/dashboard/subscriptions" className="btn srv-subs">{t('اشتراكاتي')}</Link>
          </header>
          <nav className="srv-quick" aria-label="quick">
            <Link href="/ai-builder" className="btn sm">🤖 {t('ابني السيرفر بالذكاء الاصطناعي')}</Link>
            <Link href="/templates" className="btn sm">🧩 {t('قوالب السيرفرات')}</Link>
            <Link href="/analytics" className="btn sm">📊 {t('التحليلات ودرجة الصحة')}</Link>
            <Link href="/agency" className="btn sm">🏢 {t('باقات الوكالات')}</Link>
          </nav>
          {!list.length ? (
            <div className="card empty srv-empty">
              <p>{t('مفيش سيرفرات بصلاحية إدارة على حسابك.')}</p>
            </div>
          ) : (
            <div className="srv-grid">
              {list.map((g) => {
                const icon = iconUrl(g.id, g.icon, 128);
                const info = bot.get(g.id);
                const inGuild = !!info;
                const sub = subs.get(g.id);
                const subActive = sub && new Date(sub.expires_at).getTime() > now;
                const daysLeft = subActive ? Math.ceil((new Date(sub.expires_at).getTime() - now) / 864e5) : 0;
                const meta = [];
                if (inGuild && info.member_count != null) meta.push(`${fmt(info.member_count)} ${t('عضو')}`);
                if (g.owner) meta.push(t('المالك'));
                else if (g.staff) meta.push(t('طاقم'));
                return (
                  <article key={g.id} className={`srv-card${inGuild ? '' : ' srv-card-off'}`}>
                    {icon ? <img className="srv-ava" src={icon} alt="" /> : <div className="srv-ava srv-ph">{g.name[0]}</div>}
                    <div className="srv-info">
                      <div className="srv-name-row">
                        <b className="srv-name" title={g.name}>{g.name}</b>
                        {subActive && <span className="srv-plan">{sub.plan_name || t('اشتراك نشط')}{daysLeft <= 3650 ? ` · ${fmt(daysLeft)} ${t('يوم متبقي')}` : ''}</span>}
                        {inGuild && !subActive && <span className="srv-plan srv-plan-free">{t('الخطة المجانية')}</span>}
                      </div>
                      <p className="srv-meta">
                        <span className={`srv-status ${inGuild ? 'on' : 'off'}`}><i className="srv-dot" />{t(inGuild ? 'البوت موجود' : 'البوت مش موجود')}</span>
                        {meta.map((m) => <span key={m} className="srv-meta-item">{m}</span>)}
                      </p>
                    </div>
                    {inGuild
                      ? <Link href={`/dashboard/${g.id}`} className="btn primary srv-act">{t('إدارة')}<span className="srv-arrow" aria-hidden="true">←</span></Link>
                      : <a href={`/invite?guild_id=${g.id}`} className="btn srv-act">{t('إضافة البوت')}</a>}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </>
  );
}
