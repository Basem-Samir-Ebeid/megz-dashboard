import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/platform';
import { getRoles, getChannels, isDangerousRole, dangerousPermsOf } from '@/lib/discord';

export const dynamic = 'force-dynamic';
// 🧠 الأوامر الذكية والإشراف: محرر أوامر مخصصة سهل (شروط/أزرار/دخل) + استثناءات
// وتصعيد الأوتومود + مراجعة استئنافات الحظر + عمليات رتب جماعية + تسمية السمعة.
// الحفظ في نفس service_config اللي البوت بيقراه — من غير لمس lib/schema.js.
const ID = /^\d{17,20}$/;
const RULES = ['phishing', 'invites', 'links', 'words', 'regex', 'mentions', 'emoji', 'caps', 'repeat', 'attachments', 'spam', 'ai'];
const clamp = (v, d, min, max) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };
const ids = (arr, max = 25) => (Array.isArray(arr) ? arr : []).map(String).filter((x) => ID.test(x)).slice(0, max);
const str = (v, max) => String(v ?? '').slice(0, max);

async function getConfig(gid, service) {
  const { rows } = await q('SELECT config FROM service_config WHERE guild_id=$1 AND service=$2', [gid, service]);
  return rows[0]?.config || {};
}
async function mergeConfig(gid, service, patch) {
  await q(`INSERT INTO service_config(guild_id,service,config) VALUES($1,$2,$3)
    ON CONFLICT (guild_id,service) DO UPDATE SET config = service_config.config || EXCLUDED.config`,
    [gid, service, JSON.stringify(patch)]);
}
async function queueBot(gid, kind, payload, me) {
  const { rows: [r] } = await q(
    'INSERT INTO bot_commands(guild_id,kind,payload,created_by,created_by_name) VALUES($1,$2,$3,$4,$5) RETURNING id',
    [gid, kind, JSON.stringify(payload), me.id, me.name || null]);
  await q("SELECT pg_notify('megz_bot_commands', $1)", [String(r.id)]).catch(() => {});
  return r.id;
}

function sanitizeCommand(c) {
  const name = str(c?.name, 30).trim().toLowerCase().replace(/^\W+/, '').replace(/\s+/g, '');
  if (!name) return null;
  const kind = c.kind === 'income' ? 'income' : 'reply';
  const inc = c.income || {};
  let min = Math.floor(clamp(inc.min, 50, 1, 1000000));
  let max = Math.floor(clamp(inc.max, 150, 1, 1000000));
  if (max < min) [min, max] = [max, min];
  return {
    name, kind,
    response: str(c.response, 1800),
    else_response: str(c.else_response, 1800),
    as_embed: !!c.as_embed, embed_title: str(c.embed_title, 200),
    embed_color: /^#[0-9a-f]{6}$/i.test(c.embed_color || '') ? c.embed_color : '#7c5cff',
    roles_mode: c.roles_mode === 'only' ? 'only' : 'all',
    roles: ids(c.roles),
    cooldown: Math.floor(clamp(c.cooldown, kind === 'income' ? 3600 : 5, 0, 2592000)),
    delete_trigger: !!c.delete_trigger,
    actions_enabled: !!c.actions_enabled,
    conditions: (Array.isArray(c.conditions) ? c.conditions : []).slice(0, 10)
      .filter((x) => x && ['has_role', 'no_role', 'in_channel', 'args_contains', 'chance'].includes(x.type))
      .map((x) => ({ type: x.type, value: x.type === 'chance' ? clamp(x.value, 50, 0, 100) : str(x.value, 100) })),
    buttons: (Array.isArray(c.buttons) ? c.buttons : []).slice(0, 5)
      .filter((b) => b && str(b.label, 80).trim())
      .map((b) => ({
        label: str(b.label, 80).trim(), emoji: str(b.emoji, 32).trim(),
        style: ['primary', 'secondary', 'success', 'danger'].includes(b.style) ? b.style : 'primary',
        action: ['reply', 'give_role', 'remove_role', 'toggle_role'].includes(b.action) ? b.action : 'reply',
        value: str(b.value, 1800), ephemeral: b.ephemeral !== false,
      })),
    income: {
      min, max,
      multipliers: (Array.isArray(inc.multipliers) ? inc.multipliers : []).slice(0, 20)
        .filter((m) => m && ID.test(String(m.role || '')))
        .map((m) => ({ role: String(m.role), multiplier: clamp(m.multiplier, 1, 0.1, 10) })),
      success_msg: str(inc.success_msg, 1800), cooldown_msg: str(inc.cooldown_msg, 1800),
    },
  };
}

// حارس الرتب الخطيرة وقت الحفظ (نفس قائمة البوت في lib/discord.js): أي أتمتة بتمنح رتبة —
// أزرار give_role/toggle_role، وقوالب {give_role:ID} لما الإجراءات مفعّلة — لازم الرتبة تكون
// عادية (من غير Administrator/ManageGuild/ManageRoles/ManageWebhooks/MentionEveryone) ومش مُدارة
// ومش @everyone. إزالة رتبة (remove_role) مسموحة دايمًا. لو مقدرناش نتحقق من رتب السيرفر
// بنرفض الحفظ (fail-closed) بدل ما نعدّي منح ممكن يكون خطير.
async function assertGrantableRoles(gid, commands) {
  const grantIds = new Set();
  for (const c of commands) {
    for (const b of c.buttons || []) {
      if (b.action === 'give_role' || b.action === 'toggle_role') {
        if (!ID.test(String(b.value || ''))) return 'زر منح رتبة من غير رتبة مختارة — اختار رتبة أو غيّر إجراء الزر';
        grantIds.add(String(b.value));
      }
    }
    if (c.actions_enabled) {
      for (const text of [c.response, c.else_response]) {
        for (const m of String(text || '').matchAll(/\{\s*(?:give_role|toggle_role)\b[^}]*?(\d{17,20})/gi)) grantIds.add(m[1]);
      }
    }
  }
  if (!grantIds.size) return null;
  const roles = await getRoles(gid).catch(() => null);
  if (!Array.isArray(roles)) return 'مش قادر أتحقق من رتب السيرفر دلوقتي — حاول تحفظ تاني بعد شوية';
  const byId = new Map(roles.map((r) => [r.id, r]));
  for (const id of grantIds) {
    if (id === gid) return 'مينفعش أتمتة تمنح رتبة @everyone';
    const r = byId.get(id);
    if (!r) return 'فيه رتبة منح مش موجودة في السيرفر — راجع أزرار/قوالب الأوامر';
    if (r.managed) return `رتبة «${r.name}» مُدارة (بتاعة بوت/تكامل) ومينفعش تتمنح بأتمتة`;
    if (isDangerousRole(r)) return `مينفعش أتمتة تمنح رتبة «${r.name}» لأن فيها صلاحيات خطيرة (${dangerousPermsOf(r).join('، ')}). اختار رتبة عادية من غير صلاحيات إدارية.`;
  }
  return null;
}

export async function GET(req, { params }) {
  params = await params;
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  const gid = params.id;
  const [customcmds, automod, reputation, appeals, roles, channels, bulkOps] = await Promise.all([
    getConfig(gid, 'customcmds'), getConfig(gid, 'automod'), getConfig(gid, 'reputation'),
    q(`SELECT a.id, a.case_no, a.user_id, a.answers, a.status, a.decided_by, a.decision_note, a.created_at,
         c.reason AS ban_reason, c.banned_by, c.banned_at
       FROM appeals a LEFT JOIN appeal_cases c ON c.guild_id=a.guild_id AND c.case_no=a.case_no
       WHERE a.guild_id=$1 ORDER BY (a.status='pending') DESC, a.id DESC LIMIT 50`, [gid])
      .then((r) => r.rows).catch(() => []),
    getRoles(gid).catch(() => null), getChannels(gid).catch(() => null),
    q(`SELECT id, payload, status, result, created_by_name, created_at FROM bot_commands
       WHERE guild_id=$1 AND kind='bulk_roles' ORDER BY id DESC LIMIT 10`, [gid]).then((r) => r.rows).catch(() => []),
  ]);
  return NextResponse.json({
    ok: true, customcmds, automod, reputation, appeals, bulkOps,
    roles: (roles || []).filter((r) => r.id !== gid).sort((a, b) => b.position - a.position)
      .map((r) => ({ id: r.id, name: r.name, managed: !!r.managed, dangerous: isDangerousRole(r) })),
    channels: (channels || []).filter((c) => [0, 5].includes(c.type)).map((c) => ({ id: c.id, name: c.name })),
  });
}

export async function POST(req, { params }) {
  params = await params;
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  const gid = params.id, me = g.session.user;
  let b; try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }

  if (b.action === 'save_customcmds') {
    const commands = (Array.isArray(b.commands) ? b.commands : []).slice(0, 50).map(sanitizeCommand).filter(Boolean);
    const seen = new Set();
    for (const c of commands) { if (seen.has(c.name)) return bad(`اسم الأمر «${c.name}» مكرر`); seen.add(c.name); }
    const roleErr = await assertGrantableRoles(gid, commands);
    if (roleErr) return bad(roleErr);
    const prefix = str(b.prefix || '!', 3).trim() || '!';
    await mergeConfig(gid, 'customcmds', { prefix, commands });
    await logActivity(gid, me, 'customcmds', `حفظ ${commands.length} أمر مخصص من محرر الأوامر الذكية`);
    return NextResponse.json({ ok: true, count: commands.length });
  }

  if (b.action === 'save_automod') {
    const patch = {
      escalation_enabled: b.escalation_enabled !== false,
      escalation_warn_at: Math.floor(clamp(b.escalation_warn_at, 2, 0, 100)),
      escalation_timeout_at: Math.floor(clamp(b.escalation_timeout_at, 3, 0, 100)),
      escalation_timeout_minutes: Math.floor(clamp(b.escalation_timeout_minutes, 10, 1, 40320)),
      escalation_ban_at: Math.floor(clamp(b.escalation_ban_at, 0, 0, 100)),
      escalation_window_days: Math.floor(clamp(b.escalation_window_days, 7, 1, 365)),
    };
    for (const rule of RULES) {
      patch[`${rule}_exempt_roles`] = ids(b.exemptions?.[rule]?.roles);
      patch[`${rule}_exempt_channels`] = ids(b.exemptions?.[rule]?.channels);
    }
    await mergeConfig(gid, 'automod', patch);
    await logActivity(gid, me, 'automod', 'تحديث استثناءات القواعد وسلّم التصعيد');
    return NextResponse.json({ ok: true });
  }

  if (b.action === 'save_reputation') {
    const name = str(b.name, 30).trim() || 'سمعة';
    const emoji = str(b.emoji, 32).trim() || '⭐';
    await mergeConfig(gid, 'reputation', { name, emoji });
    await logActivity(gid, me, 'reputation', `تسمية السمعة: ${emoji} ${name}`);
    return NextResponse.json({ ok: true, name, emoji });
  }

  if (b.action === 'appeal_decide') {
    const appealId = Number(b.appeal_id);
    if (!Number.isInteger(appealId) || appealId < 1) return bad('طلب غير صالح');
    if (!['acc', 'rej'].includes(b.kind)) return bad('قرار غير صالح');
    const { rows: [ap] } = await q("SELECT id FROM appeals WHERE id=$1 AND guild_id=$2 AND status='pending'", [appealId, gid]).catch(() => ({ rows: [] }));
    if (!ap) return bad('الطلب مش موجود أو اتقرر فيه خلاص', 404);
    const id = await queueBot(gid, 'appeal_decide',
      { appeal_id: appealId, kind: b.kind, note: str(b.note, 800), actor_id: me.id }, me);
    await logActivity(gid, me, 'appeals', `قرار استئناف #A-${appealId}: ${b.kind === 'acc' ? 'قبول' : 'رفض'} (من الداشبورد)`);
    return NextResponse.json({ ok: true, queued: id });
  }

  if (b.action === 'bulk_roles') {
    const roleId = String(b.role_id || '');
    if (!ID.test(roleId) || roleId === gid) return bad('اختار رتبة صالحة');
    const roles = await getRoles(gid).catch(() => null);
    const role = (roles || []).find((r) => r.id === roleId);
    if (!role || role.managed) return bad('الرتبة دي مش متاحة (مُدارة أو مش موجودة)');
    if (b.op === 'add' && isDangerousRole(role)) return bad('رتبة خطرة (صلاحيات إدارية) — المنح الجماعي ممنوع ليها');
    const filter = ['all', 'has_role', 'no_role', 'humans', 'bots'].includes(b.filter) ? b.filter : 'all';
    const filterRoleId = String(b.filter_role_id || '');
    if ((filter === 'has_role' || filter === 'no_role') && !ID.test(filterRoleId)) return bad('اختار رتبة الفلتر');
    const cap = Math.floor(clamp(b.cap, 200, 1, 500));
    const id = await queueBot(gid, 'bulk_roles', {
      action: b.op === 'remove' ? 'remove' : 'add', role_id: roleId, filter,
      filter_role_id: filterRoleId, cap, actor_id: me.id,
    }, me);
    await logActivity(gid, me, 'bulk_roles', `عملية رتب جماعية: ${b.op === 'remove' ? 'إزالة' : 'منح'} ${role.name} (فلتر ${filter}، سقف ${cap})`);
    return NextResponse.json({ ok: true, queued: id });
  }

  return bad('إجراء غير معروف');
}
