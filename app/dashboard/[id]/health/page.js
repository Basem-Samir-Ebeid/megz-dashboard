import { redirect } from 'next/navigation';
import { getSession, hasGuild } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { botRaw, getRoles } from '@/lib/discord';
import FCard from '@/components/FCard';
import ErrorSeen from '@/components/ErrorSeen';
import { ago, uptime, fmt } from '@/lib/format';

export const dynamic = 'force-dynamic';

const NEED = [[4, 'Manage Channels', 'إنشاء وتعديل الرومات'], [28, 'Manage Roles', 'الرتب التلقائية وريأكشن رولز'], [5, 'Manage Server', 'الدعوات'], [10, 'View Channels', 'رؤية الرومات'],
  [11, 'Send Messages', 'إرسال الرسائل'], [14, 'Embed Links', 'الأمبد'], [15, 'Attach Files', 'الصور'], [13, 'Manage Messages', 'الإشراف'], [1, 'Kick Members', 'الطرد'], [2, 'Ban Members', 'الحظر'],
  [40, 'Moderate Members', 'التايم أوت'], [7, 'View Audit Log', 'سجل الأحداث']];

function Row({ ok, warn, label, note }) {
  return (
    <div className="check"><span style={{ minWidth: 0 }}>{label}{note && <span className="muted" style={{ display: 'block', fontSize: '.8rem', lineHeight: 1.5 }}>{note}</span>}</span><span className={`st badge ${ok ? 'green' : warn ? '' : 'red'}`}>{ok ? 'تمام' : warn ? 'تنبيه' : 'مشكلة'}</span></div>
  );
}

export default async function Health({ params }) {
  params = await params; // Next 15: params is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  if (!hasGuild(s, params.id)) redirect('/dashboard');
  await ensure();
  const gid = params.id;
  const app = process.env.DISCORD_CLIENT_ID;
  const [{ rows: [b] }, { rowCount: inGuild }, gl, gu, me, roles] = await Promise.all([
    q('SELECT * FROM bot_status WHERE id=1'),
    q('SELECT 1 FROM bot_guilds WHERE guild_id=$1', [gid]),
    botRaw('GET', `/applications/${app}/commands`),
    botRaw('GET', `/applications/${app}/guilds/${gid}/commands`),
    botRaw('GET', `/guilds/${gid}/members/${app}`),
    getRoles(gid),
  ]);
  const online = !!b && Date.now() - new Date(b.last_heartbeat).getTime() < 150000;
  const nGlobal = gl.ok ? (gl.data || []).length : null;
  const nGuild = gu.ok ? (gu.data || []).length : null;
  const names = (gl.ok && nGlobal ? gl.data : gu.ok ? gu.data || [] : []).map((c) => c.name).sort();

  let cmd;
  if (nGlobal == null && nGuild == null) cmd = { ok: false, t: 'مقدرتش أسأل ديسكورد عن الأوامر (تأكد من DISCORD_CLIENT_ID و DISCORD_BOT_TOKEN في Vercel).' };
  else if (nGlobal > 0 && !nGuild) cmd = { ok: true, t: `الأوامر متسجلة عالميًا (${nGlobal} أمر) وتظهر في كل السيرفرات. لو لسه مش ظاهرة اقفل ديسكورد وافتحه (Ctrl+R).` };
  else if (nGlobal > 0 && nGuild > 0) cmd = { ok: false, warn: true, t: `الأوامر متسجلة مرتين: ${nGlobal} عالمي و${nGuild} خاص بالسيرفر ده، فهتظهر مكررة. السبب إعداد GUILD_ID على جهاز البوت.` };
  else if (nGuild > 0) cmd = { ok: false, warn: true, t: `الأوامر متسجلة للسيرفر ده بس (${nGuild} أمر)، مش عالميًا. السيرفرات التانية مش هتشوفها. السبب غالبًا إعداد GUILD_ID على جهاز البوت.` };
  else cmd = { ok: false, t: 'مفيش أي أوامر متسجلة عند ديسكورد. البوت لازم يسجّلها وقت التشغيل، شوف آخر خطأ تحت أو لوج البوت.' };

  // صلاحيات البوت في السيرفر ده
  let perms = null;
  if (me.ok && Array.isArray(roles)) {
    const mine = new Set(me.data?.roles || []);
    let v = 0n;
    for (const r of roles) if (r.id === gid || mine.has(r.id)) v |= BigInt(r.permissions || 0);
    perms = (v & 8n) ? 'admin' : v;
  }
  const has = (bit) => perms === 'admin' || (perms != null && (perms >> BigInt(bit)) & 1n);

  return (
    <div>
      <h1>🩺 صحة البوت</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>حالة الاتصال، تسجيل الأوامر، وصلاحيات البوت في السيرفر ده.</p>

      <FCard icon="🤖" title="الاتصال" style={{ marginBottom: 16 }}>
        <Row ok={online} label="البوت متصل" note={online ? `${b.ping}ms · شغال من ${uptime(b.started_at)}${b.tag ? ` · ${b.tag}` : ''}` : b ? `آخر إشارة ${ago(b.last_heartbeat)}` : 'لسه مبعتش إشارة'} />
        <Row ok={!!inGuild} label="البوت موجود في السيرفر ده" note={b ? `البوت في ${fmt(b.guild_count)} سيرفر` : null} />
      </FCard>

      <FCard icon="⌨️" title="تسجيل أوامر السلاش" style={{ marginBottom: 16 }}>
        <Row ok={cmd.ok} warn={cmd.warn} label="حالة التسجيل عند ديسكورد" note={nGlobal != null ? `عالمي ${nGlobal}${nGuild != null ? ` · للسيرفر ده ${nGuild}` : ''}` : null} />
        <p className="muted" style={{ margin: '4px 0 12px', fontSize: '.88rem' }}>{cmd.t}</p>
        {b?.cmd_checked_at ? (
          <>
            <Row ok={b.cmd_expected == null || b.cmd_expected === (b.cmd_scope === 'guild' ? b.cmd_guild : b.cmd_global)} label="عدد الأوامر في كود البوت مقابل المسجّل"
              note={`${b.cmd_expected} في الكود · ${b.cmd_scope === 'guild' ? `${b.cmd_guild} لسيرفر واحد` : `${b.cmd_global} عالمي`} · فُحص ${ago(b.cmd_checked_at)}`} />
            <Row ok={b.cmd_scope !== 'guild'} warn label="نطاق التسجيل من جهاز البوت" note={b.cmd_scope === 'guild' ? 'سيرفر واحد (GUILD_ID مضبوط)' : 'عالمي'} />
            {b.cmd_error && <div className="msg err" style={{ margin: '6px 0 10px', direction: 'ltr', textAlign: 'left', wordBreak: 'break-word' }}>{b.cmd_error}</div>}
          </>
        ) : <p className="muted" style={{ fontSize: '.85rem', margin: '0 0 10px' }}>تفاصيل تسجيل البوت نفسه (آخر خطأ وعدد الأوامر في الكود) هتظهر بعد تركيب ملف health.js على جهاز البوت.</p>}
        {names.length > 0 && <details className="item" style={{ marginBottom: 12 }}><summary>الأوامر المسجّلة ({names.length})</summary><div className="chips">{names.map((n) => <span key={n} className="chip"><code>/{n}</code></span>)}</div></details>}
      </FCard>

      <FCard icon="🚨" title="آخر خطأ في البوت" style={{ marginBottom: 16 }}>
        {b?.last_error ? (
          <ErrorSeen ts={b.last_error_at ? new Date(b.last_error_at).toISOString() : new Date().toISOString()}>
            <div className="msg err" style={{ direction: 'ltr', textAlign: 'left', wordBreak: 'break-word', marginBottom: 6 }}>{b.last_error}</div>
            <p className="muted" style={{ fontSize: '.8rem', marginBottom: 4 }}>{b.last_error_at ? ago(b.last_error_at) : ''}</p>
          </ErrorSeen>
        ) : <p className="muted" style={{ marginBottom: 12 }}>{b?.cmd_checked_at ? 'مفيش أخطاء مسجّلة من آخر تشغيل. 🎉' : 'بعد تركيب health.js هيظهر هنا آخر خطأ بيطلع من البوت.'}</p>}
      </FCard>

      <FCard icon="🛡️" title="صلاحيات البوت في السيرفر ده" style={{ marginBottom: 16 }}>
        {perms == null ? <p className="muted" style={{ marginBottom: 12 }}>مقدرتش أقرا صلاحيات البوت في السيرفر.</p> : (
          <>
            {perms === 'admin' && <p className="muted" style={{ marginBottom: 8 }}>البوت عنده صلاحية Administrator، فكل الصلاحيات متاحة.</p>}
            {NEED.map(([bit, n, why]) => <Row key={n} ok={!!has(bit)} warn label={n} note={why} />)}
            <p className="muted" style={{ fontSize: '.8rem', margin: '10px 0 12px' }}>الصلاحية الناقصة بتحتاجها خدمة معينة بس. لإضافتها: إعدادات السيرفر ← الرتب ← رتبة MeGz.</p>
          </>
        )}
      </FCard>
    </div>
  );
}
