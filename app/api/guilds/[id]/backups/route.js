import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/platform';

export const dynamic = 'force-dynamic';

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, 'backup');
  if (g.res) return g.res;
  const { rows } = await q("SELECT id, kind, status, result, payload, created_at FROM bot_commands WHERE guild_id=$1 AND kind LIKE 'backup_%' ORDER BY id DESC LIMIT 4", [params.id]);
  return NextResponse.json({ ok: true, commands: rows });
}

// معاينة/استعادة الناقص (رتب ورومات، واختياريًا إعدادات البوت): بتضيف اللي مش موجود ومبتحذفش ولا تعدّل هيكل موجود.
// القوالب: أي نسخة ليها «كود قالب» (TPL-XXXXXXXX) يقدر أي سيرفر يطبّقه بالكود — الهيكل + الإعدادات.
export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, 'backup');
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }

  // إنشاء/قراءة كود قالب لنسخة تخص السيرفر ده
  if (b.action === 'code') {
    const bid = Number(b.backup_id);
    const { rows: [bk] } = await q('SELECT id, code FROM backups WHERE id=$1 AND guild_id=$2', [bid, params.id]);
    if (!bk) return bad('النسخة مش موجودة');
    let code = bk.code;
    if (!code) {
      code = 'TPL-' + crypto.randomBytes(4).toString('hex').toUpperCase();
      await q('UPDATE backups SET code=$1 WHERE id=$2', [code, bid]);
    }
    return NextResponse.json({ ok: true, code });
  }

  const action = b.action === 'restore' ? 'restore' : b.action === 'preview' ? 'preview' : null;
  if (!action) return bad('أمر غير معروف');

  let bid, sourceGuild = params.id, applySettings = false, viaCode = false;
  if (b.code) {
    // تطبيق قالب بكود: النسخة ممكن تخص سيرفر تاني
    const { rows: [bk] } = await q('SELECT id, guild_id FROM backups WHERE code=$1', [String(b.code).trim().toUpperCase()]);
    if (!bk) return bad('الكود مش موجود — اتأكد منه وحاول تاني');
    bid = bk.id; sourceGuild = bk.guild_id; viaCode = true;
    applySettings = action === 'restore';
  } else {
    bid = Number(b.backup_id);
    if (!(await q('SELECT 1 FROM backups WHERE id=$1 AND guild_id=$2', [bid, params.id])).rowCount) return bad('النسخة مش موجودة');
    applySettings = action === 'restore' && b.apply_settings === true;
  }
  // خيارات الاستعادة بنفس عقد البوت (backupRestore.js): preset + delete_extra
  // + confirm_delete + confirm_name (اسم السيرفر بالظبط). البوت هو اللي بيتحقق
  // من مطابقة الاسم ومن إن حذف الزائد لمالك السيرفر بس؛ هنا بنتحقق من الشكل بس.
  const PRESETS = ['safe', 'structure', 'members', 'settings', 'full'];
  const preset = PRESETS.includes(b.preset) ? b.preset : 'safe';
  // كود القالب اتشارك أصلًا لنسخ الهيكل+الإعدادات (ملء الناقص) — مينفعش يوسّع
  // نطاقه لمكوّنات تانية (أعضاء/حظر/استعادة كاملة) من غير إذن صاحب النسخة.
  if (viaCode && preset !== 'safe') return bad('تطبيق القالب بالكود متاح بالإعداد الآمن بس (ملء الناقص)');
  const deleteExtra = b.delete_extra === true;
  if (deleteExtra && !['structure', 'members', 'full'].includes(preset)) return bad('حذف العناصر الزائدة متاح مع الاستعادة الكاملة بس');
  if (action === 'restore' && deleteExtra && b.confirm_delete !== true) return bad('حذف العناصر الزائدة محتاج تأكيد صريح');
  const confirmName = typeof b.confirm_name === 'string' ? b.confirm_name.trim().slice(0, 100) : '';
  if (action === 'restore' && deleteExtra && !confirmName) return bad('للتأكيد اكتب اسم السيرفر بالظبط');
  if ((await q("SELECT 1 FROM bot_commands WHERE guild_id=$1 AND kind LIKE 'backup_%' AND status IN ('pending','running')", [params.id])).rowCount) return bad('فيه عملية استعادة شغالة، استنى لحد ما تخلص.');
  const payload = { backup_id: bid, preset };
  if (deleteExtra) { payload.delete_extra = true; if (action === 'restore') payload.confirm_delete = true; }
  if (confirmName) payload.confirm_name = confirmName;
  if (viaCode) { payload.source_guild_id = sourceGuild; if (preset === 'safe') payload.apply_settings = applySettings; }
  else if (applySettings && preset === 'safe') {
    // البوت: components الصريحة بتكسب الـpreset، فبنبعت مكوّنات safe + settings
    // عشان «تطبيق إعدادات البوت» يفضل شغال مع الإعداد الآمن.
    payload.components = ['roles', 'categories', 'channels', 'permissions', 'settings'];
  }
  const { rows: [r] } = await q("INSERT INTO bot_commands(guild_id,kind,payload,created_by,created_by_name) VALUES($1,$2,$3,$4,$5) RETURNING id",
    [params.id, `backup_${action}`, JSON.stringify(payload), g.session.user.id, g.session.user.name || null]);
  try { await q("SELECT pg_notify('megz_bot_commands','1')"); } catch { /* polling fallback */ }
  if (action === 'restore') await logActivity(params.id, g.session.user, 'backup', sourceGuild !== params.id ? `تطبيق قالب (${preset}) من النسخة #${bid} (سيرفر ${sourceGuild})` : `استعادة (${preset}${deleteExtra ? ' + حذف الزائد' : ''}) من النسخة #${bid}${applySettings && preset === 'safe' ? ' + إعدادات البوت' : ''}`);
  return NextResponse.json({ ok: true, id: r.id });
}
