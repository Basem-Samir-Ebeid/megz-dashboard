import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/platform';
import { getChannels, getRoles } from '@/lib/discord';
import { enqueueBotCommand } from '@/lib/botCommands';
import { ensureExtras, anyPlan } from '@/lib/guildExtras';
import { TEMPLATES, getTemplate, templateCounts, normName } from '@/lib/templates';
import { listCustomTemplates, getCustomTemplate } from '@/lib/customTemplates';

export const dynamic = 'force-dynamic';

// GET: عدد مرات استخدام كل قالب + حالة أمر بوت (?cmd=) للمتابعة بعد التطبيق
export async function GET(req, { params }) {
  params = await params;
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  await ensureExtras();
  const cmdId = new URL(req.url).searchParams.get('cmd');
  if (cmdId) {
    if (!/^\d+$/.test(cmdId)) return bad('أمر غير صالح');
    const { rows } = await q(
      'SELECT id, kind, status, result FROM bot_commands WHERE id=$1 AND guild_id=$2', [cmdId, params.id]);
    if (!rows[0]) return bad('الأمر مش موجود', 404);
    return NextResponse.json({ ok: true, command: rows[0] });
  }
  const [{ rows }, sub, custom] = await Promise.all([
    q('SELECT template_key, uses FROM template_uses'),
    anyPlan(params.id),
    listCustomTemplates({ enabledOnly: true }).catch(() => []),
  ]);
  const uses = Object.fromEntries(rows.map((r) => [r.template_key, r.uses]));
  return NextResponse.json({
    ok: true, subscribed: sub.ok, plan: sub.plan,
    templates: [...TEMPLATES, ...custom].map((t) => ({ key: t.key, premium: !!t.premium, uses: uses[t.key] || 0, ...templateCounts(t) })),
  });
}

// POST {action:'preview', template} — عدّادات حقيقية من ديسكورد + توكن تأكيد 60 ثانية
// POST {action:'apply', template, token} — دمج فقط عبر طابور أوامر البوت
export async function POST(req, { params }) {
  params = await params;
  // بدون section: المديرين بس (Manage Server/Admin) — الطاقم الممنوح أقسام مش داخل،
  // والبوت بيتحقق كمان إن المنفّذ Administrator أو مالك السيرفر قبل ما ينشئ أي حاجة.
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const tpl = getTemplate(body?.template) || await getCustomTemplate(body?.template).catch(() => null);
  if (!tpl) return bad('قالب غير معروف');
  await ensureExtras();
  const gid = params.id;
  const user = g.session.user;

  if (body.action === 'preview') {
    const [channels, roles] = await Promise.all([getChannels(gid), getRoles(gid)]);
    if (!Array.isArray(channels) || !Array.isArray(roles)) {
      return bad('معرفتش أجيب بنية السيرفر من ديسكورد — جرّب تاني.', 502);
    }
    const haveCh = new Set(channels.map((c) => `${c.type}:${normName(c.name)}`));
    const haveRole = new Set(roles.map((r) => normName(r.name)));
    const missing = { categories: [], channels: [], roles: [] };
    const existing = { channels: 0, roles: 0 };
    for (const cat of tpl.categories) {
      if (!haveCh.has(`4:${normName(cat.name)}`)) missing.categories.push(cat.name);
      for (const [name, type] of cat.channels) {
        const t = type === 'v' ? 2 : 0;
        if (haveCh.has(`${t}:${normName(name)}`)) existing.channels += 1;
        else missing.channels.push(name);
      }
    }
    for (const r of tpl.roles) {
      if (haveRole.has(normName(r.name))) existing.roles += 1;
      else missing.roles.push(r.name);
    }
    const token = crypto.randomBytes(24).toString('hex');
    await q(
      `INSERT INTO template_previews(token, guild_id, template_key, user_id, expires_at)
       VALUES($1,$2,$3,$4,NOW() + INTERVAL '60 seconds')`,
      [token, gid, tpl.key, user.id]);
    return NextResponse.json({
      ok: true, template: tpl.key, counts: templateCounts(tpl),
      missing, existing, token, confirm_window_seconds: 60,
    });
  }

  if (body.action === 'apply') {
    // القوالب المدفوعة (MeGz vip + أي قالب مضاف بالكود علّمه الأدمن مدفوع):
    // التطبيق محتاج اشتراك نشط في أي خطة (فحص سيرفر، مش واجهة بس). المعاينة مفتوحة للكل.
    if (tpl.premium) {
      const sub = await anyPlan(gid);
      if (!sub.ok) {
        return bad(`👑 قالب «${tpl.title}» للمشتركين بس — اشترك في أي خطة (Go من 100 جنيه/شهر) من قسم الأسعار وبعدين طبّقه على سيرفرك.`, 402);
      }
    }
    const token = String(body.token || '');
    // التوكن بيستهلك ذرّيًا: نفس المستخدم، نفس السيرفر والقالب، ولسه في نافذة الـ60 ثانية
    const { rows } = await q(
      `UPDATE template_previews SET used=TRUE
       WHERE token=$1 AND guild_id=$2 AND template_key=$3 AND user_id=$4 AND used=FALSE AND expires_at > NOW()
       RETURNING token`,
      [token, gid, tpl.key, user.id]);
    if (!rows[0]) return bad('انتهت مهلة التأكيد (60 ثانية) — اعمل معاينة من جديد وأكّد بسرعة.');
    const cmdId = await enqueueBotCommand(gid, 'template_apply',
      { template: tpl.key, title: tpl.title, roles: tpl.roles, categories: tpl.categories },
      user.id, user.name || null);
    // عدّاد الاستخدام بيزيد عند نجاح التنفيذ فعليًا عند البوت، مش عند التسجيل
    await logActivity(gid, user, 'templates', `تطبيق قالب «${tpl.title}» (دمج — إنشاء الناقص فقط)`);
    return NextResponse.json({ ok: true, command_id: cmdId });
  }

  return bad('إجراء غير معروف');
}
