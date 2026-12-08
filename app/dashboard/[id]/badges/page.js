import { redirect } from 'next/navigation';
import FCard from '@/components/FCard';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { getUsers } from '@/lib/discord';
import { ago } from '@/lib/format';
import { getLang } from '@/lib/lang';
import { tr } from '@/lib/en';

export const dynamic = 'force-dynamic';

// تعريفات الأوسمة (نفس المفاتيح اللي البوت بيسجلها في جدول badges)
const BADGES = {
  first_daily: ['🌅', 'أول هدية', 'استلم الهدية اليومية أول مرة'],
  level5: ['⭐', 'نجم صاعد', 'وصل للمستوى 5'],
  level10: ['🌟', 'نجم لامع', 'وصل للمستوى 10'],
  level25: ['💫', 'أسطورة السيرفر', 'وصل للمستوى 25'],
  rich: ['💰', 'جيب مليان', 'جمع 10,000 عملة'],
  recruiter: ['📣', 'مسوّق السيرفر', 'جاب 5 أعضاء بدعواته'],
  gamer: ['🎮', 'بطل الألعاب', 'جمع 50 نقطة ألعاب'],
  veteran: ['🎖️', 'قديم الخير', 'عضو في السيرفر من 90 يوم'],
};

export default async function BadgesPage({ params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  if (!s?.user) redirect('/api/auth/login');
  const lang = await getLang();
  const t = (x) => tr(lang, x);
  await ensure();
  const { rows } = await q('SELECT user_id, badge, awarded_at FROM badges WHERE guild_id=$1 ORDER BY awarded_at DESC LIMIT 100', [params.id]).catch(() => ({ rows: [] }));
  const names = await getUsers(rows.map((r) => r.user_id)).catch(() => ({}));
  const counts = {};
  for (const r of rows) counts[r.badge] = (counts[r.badge] || 0) + 1;
  return (
    <>
      <FCard icon="🏅" title={t('الأوسمة')}>
        <div className="badge-summary">
          {Object.entries(BADGES).map(([k, [icon, name, desc]]) => (
            <div key={k} className={`badge-chip ${counts[k] ? '' : 'zero'}`} title={t(desc)}>
              <span className="bc-icon">{icon}</span><b>{t(name)}</b><span className="bc-count">{counts[k] || 0}</span>
            </div>
          ))}
        </div>
      </FCard>
      <FCard icon="🕒" title={t('آخر الأوسمة المكتسبة')} style={{ marginTop: 16 }}>
        {!rows.length ? <div className="empty">{t('لسه مفيش أوسمة اتسجلت. فعّل خدمة الإنجازات والأوسمة والبوت هيسجل أوسمة الأعضاء تلقائيًا.')}</div> : (
          <div className="table-wrap"><table><tbody>
            {rows.map((r, i) => {
              const b = BADGES[r.badge] || ['🏅', r.badge, ''];
              return (
                <tr key={i}>
                  <td>{b[0]}</td>
                  <td><b>{t(b[1])}</b></td>
                  <td>{names[r.user_id]?.username || r.user_id}</td>
                  <td className="muted">{ago(r.awarded_at)}</td>
                </tr>
              );
            })}
          </tbody></table></div>
        )}
      </FCard>
    </>
  );
}
