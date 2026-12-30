import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getSession, hasGuild } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { botRaw, getRoles } from '@/lib/discord';
import { BOT_COOKIE, normBot, botOf } from '@/lib/familyScope';
import FCard from '@/components/FCard';
import ErrorSeen from '@/components/ErrorSeen';
import { ago, uptime, fmt } from '@/lib/format';
import { getFamily } from '@/lib/family';

export const dynamic = 'force-dynamic';

const NEED = [[4, 'Manage Channels', 'إنشاء وتعديل الرومات'], [28, 'Manage Roles', 'الرتب التلقائية وريأكشن رولز'], [5, 'Manage Server', 'الدعوات'], [10, 'View Channels', 'رؤية الرومات'],
  [11, 'Send Messages', 'إرسال الرسائل'], [14, 'Embed Links', 'الأمبد'], [15, 'Attach Files', 'الصور'], [13, 'Manage Messages', 'الإشراف'], [1, 'Kick Members', 'الطرد'], [2, 'Ban Members', 'الحظر'],
  [40, 'Moderate Members', 'التايم أوت'], [7, 'View Audit Log', 'سجل الأحداث']];

// عدد الأوامر المتوقع في كود كل بوت عيلة (بيتعرض بس لحد ما البوت نفسه يبلّغ
// cmd_expected في bot_family_status — الرقم المُبلَّغ بيغلب ده دايمًا).
const EXPECTED_CMDS = { pop: 6, rock: 6, jazz: 6, quran: 6, voice: 2 };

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
  // البوت المختار من عند البروفايل (نفس كوكي megz_bot اللي الـlayout بيقراها):
  // الصفحة كلها لازم تعرض صحة البوت ده، مش الرئيسي دايمًا.
  const botId = normBot((await cookies()).get(BOT_COOKIE)?.value);
  const bot = botOf(botId);
  const isMain = botId === 'main';

  let b = null, inGuild = 0, gl = { ok: false }, gu = { ok: false }, me = { ok: false }, roles = null;
  if (isMain) {
    // الرئيسي: bot_status (صف واحد id=1) + ديسكورد بتوكن الرئيسي نفسه.
    const app = process.env.DISCORD_CLIENT_ID;
    [{ rows: [b] }, { rowCount: inGuild }, gl, gu, me, roles] = await Promise.all([
      q('SELECT * FROM bot_status WHERE id=1'),
      q('SELECT 1 FROM bot_guilds WHERE guild_id=$1', [gid]),
      botRaw('GET', `/applications/${app}/commands`),
      botRaw('GET', `/applications/${app}/guilds/${gid}/commands`),
      botRaw('GET', `/guilds/${gid}/members/${app}`),
      getRoles(gid),
    ]);
  } else {
    // بوت عيلة: نبضته وبياناته من صفه في bot_family_status (SELECT * عشان
    // أعمدة cmd_*/last_error تتلقط لوحدها أول ما health.js يبلّغها لكل بوت).
    // أوامره المسجلة عند ديسكورد مينفعش نسأل عنها بتوكن الرئيسي (كل تطبيق
    // بتوكنه)، فبنعتمد على تبليغ البوت نفسه. عضويته وصلاحياته في السيرفر
    // بنقراها بتوكن الرئيسي عادي من client_id المخزن في family_bots.
    const [fam, stored, r] = await Promise.all([
      q('SELECT * FROM bot_family_status WHERE bot_id=$1', [botId]).catch(() => ({ rows: [] })),
      q('SELECT client_id FROM family_bots WHERE bot_id=$1', [botId]).catch(() => ({ rows: [] })),
      getRoles(gid),
    ]);
    b = fam.rows[0] || null;
    roles = r;
    const clientId = stored.rows[0]?.client_id || null;
    if (clientId) me = await botRaw('GET', `/guilds/${gid}/members/${clientId}`);
    inGuild = me.ok ? 1 : 0;
  }
  const online = !!b && Date.now() - new Date(b.last_heartbeat).getTime() < (isMain ? 150000 : 180000);
  const nGlobal = gl.ok ? (gl.data || []).length : null;
  const nGuild = gu.ok ? (gu.data || []).length : null;
  const names = isMain ? (gl.ok && nGlobal ? gl.data : gu.ok ? gu.data || [] : []).map((c) => c.name).sort() : [];
  const expected = b?.cmd_expected ?? EXPECTED_CMDS[botId] ?? null;
  const registered = b?.cmd_scope === 'guild' ? b?.cmd_guild : b?.cmd_global;

  let cmd;
  if (!isMain) {
    if (b?.cmd_checked_at && registered != null) {
      cmd = expected == null || expected === registered
        ? { ok: true, t: `أوامر ${bot.label} متسجلة عند ديسكورد (${registered} أمر${b.cmd_scope === 'guild' ? ' للسيرفر ده' : ' عالميًا'}).` }
        : { ok: false, warn: true, t: `في الكود ${expected} أمر والمسجّل عند ديسكورد ${registered} — التسجيل لسه ما كمّلش أو في خطأ نشر، شوف آخر خطأ تحت.` };
    } else {
      cmd = { ok: false, warn: true, t: `${bot.label} لسه ما بلّغش حالة تسجيل أوامره للداشبورد${expected != null ? ` (المتوقع في الكود ${expected} أمر)` : ''}. الرقم المؤكد هيظهر أول ما البوت يبلّغها في bot_family_status.` };
    }
  } else if (nGlobal == null && nGuild == null) cmd = { ok: false, t: 'مقدرتش أسأل ديسكورد عن الأوامر (تأكد من DISCORD_CLIENT_ID و DISCORD_BOT_TOKEN في Vercel).' };
  else if (nGlobal > 0 && !nGuild) cmd = { ok: true, t: `الأوامر متسجلة عالميًا (${nGlobal} أمر) وتظهر في كل السيرفرات. لو لسه مش ظاهرة اقفل ديسكورد وافتحه (Ctrl+R).` };
  else if (nGlobal > 0 && nGuild > 0) cmd = { ok: false, warn: true, t: `الأوامر متسجلة مرتين: ${nGlobal} عالمي و${nGuild} خاص بالسيرفر ده، فهتظهر مكررة. السبب إعداد GUILD_ID على جهاز البوت.` };
  else if (nGuild > 0) cmd = { ok: false, warn: true, t: `الأوامر متسجلة للسيرفر ده بس (${nGuild} أمر)، مش عالميًا. السيرفرات التانية مش هتشوفها. السبب غالبًا إعداد GUILD_ID على جهاز البوت.` };
  else cmd = { ok: false, t: 'مفيش أي أوامر متسجلة عند ديسكورد. البوت لازم يسجّلها وقت التشغيل، شوف آخر خطأ تحت أو لوج البوت.' };

  // صلاحيات البوت المختار في السيرفر ده
  let perms = null;
  if (me.ok && Array.isArray(roles)) {
    const mine = new Set(me.data?.roles || []);
    let v = 0n;
    for (const r of roles) if (r.id === gid || mine.has(r.id)) v |= BigInt(r.permissions || 0);
    perms = (v & 8n) ? 'admin' : v;
  }
  const has = (bit) => perms === 'admin' || (perms != null && (perms >> BigInt(bit)) & 1n);
  const family = await getFamily().catch(() => []);
  const versions = [...new Set(family.map((f) => f.version).filter(Boolean))];
  const versionMismatch = versions.length > 1;
  const dbRows = family.filter((f) => f.dbConnections != null);
  const dbNear = dbRows.filter((f) => f.dbConnectionLimit && f.dbConnections / f.dbConnectionLimit >= 0.8);

  return (
    <div>
      <h1>🩺 صحة البوت{isMain ? '' : ` — ${bot.icon} ${bot.label}`}</h1>
      <p className="muted" style={{ margin: '4px 0 20px' }}>حالة اتصال {isMain ? 'البوت' : bot.label}، تسجيل أوامره، وصلاحياته في السيرفر ده.</p>

      <FCard icon="🤖" title="الاتصال" style={{ marginBottom: 16 }}>
        <Row ok={online} label={`${isMain ? 'البوت' : bot.label} متصل`} note={online ? `${b.ping}ms · شغال من ${uptime(b.started_at)}${b.tag ? ` · ${b.tag}` : ''}` : b ? `آخر إشارة ${ago(b.last_heartbeat)}` : 'لسه مبعتش إشارة'} />
        <Row ok={!!inGuild} label={`${isMain ? 'البوت' : bot.label} موجود في السيرفر ده`} note={b?.guild_count != null ? `${isMain ? 'البوت' : bot.label} في ${fmt(b.guild_count)} سيرفر` : null} />
      </FCard>

      <FCard icon="🧩" title="إصدارات العيلة وحدود قاعدة البيانات" style={{ marginBottom: 16 }}>
        {versionMismatch && <div className="msg err" style={{ marginBottom: 10 }}>⚠️ إصدارات البوتات مش متطابقة ({versions.join(' / ')}) — حدّث كل فولدرات العيلة من نفس النسخة واعمل ريستارت للكل.</div>}
        {family.map((f) => (
          <Row key={f.bot_id} ok={!!f.version && !versionMismatch} warn={!f.version || versionMismatch}
            label={`${f.name}${f.version ? ` — v${f.version}` : ''}`}
            note={f.version ? (f.online ? 'أونلاين' : 'أوفلاين') : 'لسه ما بلّغش رقم الإصدار (هيظهر أول ما البوت يكتب version في نبضته)'} />
        ))}
        {dbNear.length > 0
          ? <div className="msg err" style={{ marginTop: 10 }}>⚠️ اتصالات قاعدة البيانات قربت من الحد: {dbNear.map((f) => `${f.name} ${f.dbConnections}/${f.dbConnectionLimit}`).join(' · ')}</div>
          : <p className="muted" style={{ fontSize: '.85rem', margin: '10px 0 12px' }}>{dbRows.length ? `اتصالات قاعدة البيانات: ${dbRows.map((f) => `${f.name} ${f.dbConnections}${f.dbConnectionLimit ? `/${f.dbConnectionLimit}` : ''}`).join(' · ')}` : 'بيانات اتصالات قاعدة البيانات لسه مش متاحة من نبضات البوتات — التنبيه هيظهر هنا تلقائيًا أول ما تتبلّغ وقربت من الحد.'}</p>}
      </FCard>

      <FCard icon="⌨️" title="تسجيل أوامر السلاش" style={{ marginBottom: 16 }}>
        <Row ok={cmd.ok} warn={cmd.warn} label="حالة التسجيل عند ديسكورد" note={isMain
          ? (nGlobal != null ? `عالمي ${nGlobal}${nGuild != null ? ` · للسيرفر ده ${nGuild}` : ''}` : null)
          : (expected != null ? `${expected} أمر في الكود${b?.cmd_checked_at && registered != null ? ` · ${registered} مسجّل` : ''}` : null)} />
        <p className="muted" style={{ margin: '4px 0 12px', fontSize: '.88rem' }}>{cmd.t}</p>
        {b?.cmd_checked_at ? (
          <>
            <Row ok={b.cmd_expected == null || b.cmd_expected === (b.cmd_scope === 'guild' ? b.cmd_guild : b.cmd_global)} label="عدد الأوامر في كود البوت مقابل المسجّل"
              note={`${b.cmd_expected} في الكود · ${b.cmd_scope === 'guild' ? `${b.cmd_guild} لسيرفر واحد` : `${b.cmd_global} عالمي`} · فُحص ${ago(b.cmd_checked_at)}`} />
            <Row ok={b.cmd_scope !== 'guild'} warn label="نطاق التسجيل من جهاز البوت" note={b.cmd_scope === 'guild' ? 'سيرفر واحد (GUILD_ID مضبوط)' : 'عالمي'} />
            {b.cmd_error && <div className="msg err" style={{ margin: '6px 0 10px', direction: 'ltr', textAlign: 'left', wordBreak: 'break-word' }}>{b.cmd_error}</div>}
          </>
        ) : isMain ? <p className="muted" style={{ fontSize: '.85rem', margin: '0 0 10px' }}>تفاصيل تسجيل البوت نفسه (آخر خطأ وعدد الأوامر في الكود) هتظهر بعد تركيب ملف health.js على جهاز البوت.</p> : null}
        {names.length > 0 && <details className="item" style={{ marginBottom: 12 }}><summary>الأوامر المسجّلة ({names.length})</summary><div className="chips">{names.map((n) => <span key={n} className="chip"><code>/{n}</code></span>)}</div></details>}
      </FCard>

      <FCard icon="🚨" title={`آخر خطأ في ${isMain ? 'البوت' : bot.label}`} style={{ marginBottom: 16 }}>
        {b?.last_error ? (
          <ErrorSeen ts={b.last_error_at ? new Date(b.last_error_at).toISOString() : new Date().toISOString()}>
            <div className="msg err" style={{ direction: 'ltr', textAlign: 'left', wordBreak: 'break-word', marginBottom: 6 }}>{b.last_error}</div>
            <p className="muted" style={{ fontSize: '.8rem', marginBottom: 4 }}>{b.last_error_at ? ago(b.last_error_at) : ''}</p>
          </ErrorSeen>
        ) : <p className="muted" style={{ marginBottom: 12 }}>{b?.cmd_checked_at ? 'مفيش أخطاء مسجّلة من آخر تشغيل. 🎉' : isMain ? 'بعد تركيب health.js هيظهر هنا آخر خطأ بيطلع من البوت.' : `${bot.label} لسه ما بلّغش أخطاءه للداشبورد، فمش هنعرض أخطاء بوت تاني مكانه.`}</p>}
      </FCard>

      <FCard icon="🛡️" title={`صلاحيات ${isMain ? 'البوت' : bot.label} في السيرفر ده`} style={{ marginBottom: 16 }}>
        {perms == null ? <p className="muted" style={{ marginBottom: 12 }}>مقدرتش أقرا صلاحيات {isMain ? 'البوت' : bot.label} في السيرفر{!isMain && !inGuild ? ' (مش موجود في السيرفر ده أو الـclient_id بتاعه مش متخزن في لوحة الأدمن)' : ''}.</p> : (
          <>
            {perms === 'admin' && <p className="muted" style={{ marginBottom: 8 }}>{isMain ? 'البوت' : bot.label} عنده صلاحية Administrator، فكل الصلاحيات متاحة.</p>}
            {NEED.map(([bit, n, why]) => <Row key={n} ok={!!has(bit)} warn label={n} note={why} />)}
            <p className="muted" style={{ fontSize: '.8rem', margin: '10px 0 12px' }}>الصلاحية الناقصة بتحتاجها خدمة معينة بس. لإضافتها: إعدادات السيرفر ← الرتب ← رتبة {isMain ? 'MeGz' : bot.label}.</p>
          </>
        )}
      </FCard>
    </div>
  );
}
