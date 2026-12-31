import { AxTable } from './AstryxFields';
import Link from 'next/link';
import FCard from './FCard';
import { q } from '@/lib/db';
import { getUsers, listMembers } from '@/lib/discord';

// إحصائيات «🏅 الشارات والملخص» — بتظهر تحت إعدادات خدمة achievements.
// بتقرأ جداول البوت: badges / game_wins / wrapped_yearly / wrapped_views.
// كل استعلام بـ catch: الجداول بتتعمل من البوت أول ما الخدمة تشتغل،
// وغيابها (لسه ما اتركّبتش نسخة البوت الجديدة) مش خطأ — بنعرض فاضي.

// تعريفات الشارات — نفس مفاتيح/نقاط src/badgeSystem.js في البوت بالظبط
export const BADGE_DEFS = {
  first_daily: ['🌅', 'أول راتب', 10],
  level5: ['⭐', 'نجم صاعد', 15],
  level10: ['🌟', 'نجم لامع', 25],
  level25: ['💫', 'أسطورة السيرفر', 50],
  rich: ['💰', 'جيب مليان', 30],
  recruiter: ['📣', 'مسوّق السيرفر', 30],
  gamer: ['🎮', 'بطل الألعاب', 25],
  veteran: ['🎖️', 'قديم الخير', 20],
  loyal3: ['🏠', 'ابن السيرفر', 20],
  loyal6: ['🏡', 'من أهل البيت', 40],
  loyal12: ['👑', 'عمود السيرفر', 80],
  emoji_master: ['🎬', 'خبير الإيموجي', 30],
  pubg_expert: ['🪖', 'خبير ببجي', 30],
  word_chain_master: ['🔗', 'ملك السلسلة', 30],
  place_explorer: ['🗺️', 'مستكشف الأماكن', 25],
  clue_master: ['🔎', 'صياد الدليل', 25],
  grandmaster: ['🏆', 'البطل الشامل', 100],
  night_owl: ['🦉', 'بومة الليل', 40],
  wrapped_fan: ['🎁', 'عاشق الذكريات', 15],
};
const MILESTONES = [[90, '🏠', '3 شهور'], [180, '🏡', '6 شهور'], [365, '👑', 'سنة كاملة']];
const empty = { rows: [] };

export default async function BadgesStats({ guildId }) {
  const year = new Date().getFullYear();
  const [rarity, holders, all, wrapped, views, members] = await Promise.all([
    q('SELECT badge, COUNT(*)::int AS n FROM badges WHERE guild_id=$1 GROUP BY badge', [guildId]).catch(() => empty),
    q('SELECT COUNT(DISTINCT user_id)::int AS n FROM badges WHERE guild_id=$1', [guildId]).catch(() => empty),
    q('SELECT user_id, badge FROM badges WHERE guild_id=$1', [guildId]).catch(() => empty),
    q(`SELECT COUNT(*)::int AS members, COALESCE(SUM(messages),0)::bigint AS messages,
              COALESCE(SUM(voice_seconds),0)::bigint AS voice_seconds, COALESCE(SUM(game_wins),0)::int AS wins
       FROM wrapped_yearly WHERE guild_id=$1 AND year=$2`, [guildId, year]).catch(() => empty),
    q('SELECT COUNT(*)::int AS n FROM wrapped_views WHERE guild_id=$1 AND year=$2', [guildId, year]).catch(() => empty),
    listMembers(guildId).catch(() => null),
  ]);

  const holdersN = holders.rows[0]?.n || 0;
  const rarityMap = Object.fromEntries(rarity.rows.map((r) => [r.badge, r.n]));
  const per = new Map();
  for (const r of all.rows) {
    if (!per.has(r.user_id)) per.set(r.user_id, { userId: r.user_id, count: 0, points: 0 });
    const e = per.get(r.user_id);
    e.count += 1;
    e.points += BADGE_DEFS[r.badge]?.[2] || 0;
  }
  const collectors = [...per.values()].sort((a, b) => b.points - a.points || b.count - a.count).slice(0, 10);
  const names = await getUsers(collectors.map((c) => c.userId)).catch(() => ({}));

  // محطات عضوية جاية خلال 30 يوم (من تاريخ انضمام أعضاء ديسكورد، أول 1000 عضو)
  const now = Date.now();
  const upcoming = [];
  for (const m of (members?.ok ? members.data : []) || []) {
    if (m.user?.bot || !m.joined_at) continue;
    const joined = Date.parse(m.joined_at);
    if (!joined) continue;
    for (const [days, icon, label] of MILESTONES) {
      const at = joined + days * 864e5;
      if (at > now && at - now <= 30 * 864e5) {
        upcoming.push({ name: m.nick || m.user.global_name || m.user.username, icon, label, inDays: Math.ceil((at - now) / 864e5) });
        break;
      }
    }
  }
  upcoming.sort((a, b) => a.inDays - b.inDays);

  const w = wrapped.rows[0] || { members: 0, messages: 0, voice_seconds: 0, wins: 0 };
  const voiceHours = Math.round((Number(w.voice_seconds) || 0) / 360) / 10;

  return (
    <>
      <FCard icon="🏆" title="أكتر جامعي الشارات" sub="مرتبين بنقاط الشارات، وبعدها بعددها." style={{ marginTop: 16 }}>
        {!collectors.length ? <div className="empty">لسه مفيش شارات اتسجلت. فعّل الخدمة فوق والبوت هيسجل شارات الأعضاء تلقائيًا كل 10 دقايق.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>#</th><th>العضو</th><th>شارات</th><th>نقاط</th></tr></thead>
            <tbody>{collectors.map((c, i) => (
              <tr key={c.userId}><td>{i + 1}</td><td><b>{names[c.userId]?.username || c.userId}</b></td><td>{c.count}</td><td>{c.points}</td></tr>
            ))}</tbody>
          </AxTable></div>
        )}
        <Link href={`/dashboard/${guildId}/badges`} className="btn sm" style={{ marginTop: 12 }}>آخر الشارات المكتسبة ←</Link>
      </FCard>

      <FCard icon="💎" title="ندرة الشارات" sub={holdersN ? `النسبة من ${holdersN} عضو معاهم شارة واحدة على الأقل.` : 'لسه مفيش حد خد شارة.'} style={{ marginTop: 16 }}>
        <div className="table-wrap"><AxTable>
          <thead><tr><th>الشارة</th><th>نقاطها</th><th>خدوها</th><th>الندرة</th></tr></thead>
          <tbody>{Object.entries(BADGE_DEFS).map(([key, [icon, name, points]]) => {
            const n = rarityMap[key] || 0;
            return (
              <tr key={key}>
                <td>{icon} <b>{name}</b></td><td>{points}</td><td>{n}</td>
                <td className="muted">{holdersN ? `${Math.round((n / holdersN) * 100)}%` : '—'}</td>
              </tr>
            );
          })}</tbody>
        </AxTable></div>
      </FCard>

      <FCard icon="🎁" title={`ملخص السنة Wrapped ${year}`} sub="حالة تجميع بيانات الملخص السنوي من أول السنة." style={{ marginTop: 16 }}>
        <div className="table-wrap"><AxTable><tbody>
          <tr><td>أعضاء عندهم بيانات متجمعة</td><td><b>{w.members}</b></td></tr>
          <tr><td>رسائل متسجلة</td><td><b>{Number(w.messages).toLocaleString('ar-EG')}</b></td></tr>
          <tr><td>ساعات صوت متسجلة</td><td><b>{voiceHours.toLocaleString('ar-EG')}</b></td></tr>
          <tr><td>انتصارات ألعاب متسجلة</td><td><b>{w.wins}</b></td></tr>
          <tr><td>شافوا ملخصهم السنة دي</td><td><b>{views.rows[0]?.n || 0}</b></td></tr>
        </tbody></AxTable></div>
      </FCard>

      <FCard icon="🎉" title="محطات عضوية جاية" sub="أعضاء هيكملوا 3 شهور / 6 شهور / سنة خلال 30 يوم." style={{ marginTop: 16 }}>
        {!upcoming.length ? <div className="empty">مفيش محطات عضوية جاية خلال 30 يوم.</div> : (
          <div className="table-wrap"><AxTable><tbody>
            {upcoming.slice(0, 15).map((u, i) => (
              <tr key={i}><td>{u.icon}</td><td><b>{u.name}</b></td><td>{u.label}</td><td className="muted">بعد {u.inDays} يوم</td></tr>
            ))}
          </tbody></AxTable></div>
        )}
      </FCard>
    </>
  );
}
