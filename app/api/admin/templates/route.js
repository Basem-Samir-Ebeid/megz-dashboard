import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { isOwner } from '@/lib/platform';
import { gateOk } from '@/lib/adminGate';
import {
  ensureCustomTemplates, parseTemplateCode, fetchDiscordTemplate,
  convertDiscordTemplate, listCustomTemplates,
} from '@/lib/customTemplates';

export const dynamic = 'force-dynamic';

const bad = (error, status = 400) => NextResponse.json({ error }, { status });

// إدارة قوالب السيرفرات المضافة بالكود — للمالك فقط، fail-closed:
// جلسة Discord + OWNER_IDS + بوابة كلمة سر اللوحة، زي مراجعة الشهادات بالظبط.
async function ownerGate(req) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return { res: bad('forbidden', 403) };
  const s = await getSession();
  if (!s || !isOwner(s.user.id)) return { res: bad('للمالك فقط', 403) };
  if (!(await gateOk(s.id))) return { res: bad('سجّل دخول Admin الأول', 401) };
  return { s };
}

export async function GET(req) {
  const g = await ownerGate(req);
  if (g.res) return g.res;
  const templates = await listCustomTemplates();
  return NextResponse.json({ ok: true, templates });
}

// POST {op:'preview', code} — جلب من ديسكورد ومعاينة من غير حفظ
// POST {op:'add', code, premium?, icon?, cat?} — إعادة جلب سيرفر وحفظ (مش بنثق ببيانات العميل)
// POST {op:'toggle'|'delete', id}
export async function POST(req) {
  const g = await ownerGate(req);
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  await ensure();
  await ensureCustomTemplates();
  const audit = (op, summary) => q(
    'INSERT INTO admin_audit(op,actor_id,actor_name,summary) VALUES($1,$2,$3,$4)',
    [op, g.s.user.id, g.s.user.name || null, summary]).catch(() => {});

  if (b.op === 'preview' || b.op === 'add') {
    const code = parseTemplateCode(b.code);
    if (!code) return bad('الكود غير صالح — الصق كود القالب أو رابط discord.new/...');
    const fetched = await fetchDiscordTemplate(code);
    if (fetched.error) return bad(fetched.error, fetched.status || 502);
    const conv = convertDiscordTemplate(fetched.template);
    if (!conv.data.categories.length) return bad('القالب ده مفيهوش تصنيفات/رومات قابلة للتطبيق.');
    if (b.op === 'preview') {
      const { rows } = await q('SELECT id, title, enabled FROM custom_templates WHERE code=$1', [code]);
      return NextResponse.json({
        ok: true, code, title: conv.title, description: conv.description,
        usageCount: conv.usageCount, counts: conv.counts, truncated: conv.truncated,
        roles: conv.data.roles.map((r) => r.name),
        categories: conv.data.categories.map((c) => ({ name: c.name, channels: c.channels.map((ch) => ch[0]) })),
        existing: rows[0] || null,
      });
    }
    const key = `custom-${code.toLowerCase()}`.slice(0, 80);
    const premium = b.premium === true;
    const icon = String(b.icon || '🧩').trim().slice(0, 8) || '🧩';
    const cat = String(b.cat || 'مضافة').trim().slice(0, 40) || 'مضافة';
    const { rows } = await q(
      `INSERT INTO custom_templates(code, key, title, description, icon, cat, premium, enabled, data, added_by)
       VALUES($1,$2,$3,$4,$5,$6,$7,TRUE,$8,$9)
       ON CONFLICT (code) DO UPDATE SET title=EXCLUDED.title, description=EXCLUDED.description,
         icon=EXCLUDED.icon, cat=EXCLUDED.cat, premium=EXCLUDED.premium, enabled=TRUE,
         data=EXCLUDED.data, updated_at=NOW()
       RETURNING id`,
      [code, key, conv.title, conv.description, icon, cat, premium,
        JSON.stringify(conv.data), g.s.user.id]);
    await audit('template_add', `إضافة قالب بالكود «${conv.title}» (${code})${premium ? ' — مدفوع' : ''}`);
    return NextResponse.json({ ok: true, id: rows[0].id, key, title: conv.title, counts: conv.counts, truncated: conv.truncated });
  }

  if (b.op === 'toggle' || b.op === 'delete') {
    const id = Number(b.id);
    if (!Number.isFinite(id) || id <= 0) return bad('معرّف غير صالح');
    if (b.op === 'toggle') {
      const { rows } = await q(
        'UPDATE custom_templates SET enabled=NOT enabled, updated_at=NOW() WHERE id=$1 RETURNING title, enabled', [id]);
      if (!rows[0]) return bad('القالب مش موجود', 404);
      await audit('template_toggle', `${rows[0].enabled ? 'تفعيل' : 'تعطيل'} قالب «${rows[0].title}»`);
      return NextResponse.json({ ok: true, enabled: rows[0].enabled });
    }
    const { rows } = await q('DELETE FROM custom_templates WHERE id=$1 RETURNING title', [id]);
    if (!rows[0]) return bad('القالب مش موجود', 404);
    await audit('template_delete', `حذف قالب «${rows[0].title}»`);
    return NextResponse.json({ ok: true });
  }

  return bad('عملية غير معروفة');
}
