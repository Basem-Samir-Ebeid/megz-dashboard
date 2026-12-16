import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { isOwner } from '@/lib/platform';
import { gateOk } from '@/lib/adminGate';
import { getChannels, sendMessage } from '@/lib/discord';
import {
  ensureBotUpdates, normalizeUpdate, listBotUpdates, shapeUpdate,
  getUpdateSettings, saveUpdateSettings, updateEmbed,
} from '@/lib/botUpdates';

export const dynamic = 'force-dynamic';
const bad = (error, status = 400) => NextResponse.json({ error }, { status });

// تحديثات البوت — للمالك فقط، fail-closed زي باقي صفحات الأدمن الخاصة.
async function ownerGate(req) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return { res: bad('forbidden', 403) };
  const s = await getSession();
  if (!s || !isOwner(s.user.id)) return { res: bad('للمالك فقط', 403) };
  if (!(await gateOk(s.id))) return { res: bad('سجّل دخول Admin الأول', 401) };
  return { s };
}

async function guilds() {
  const { rows } = await q('SELECT guild_id, name, member_count FROM bot_guilds ORDER BY member_count DESC NULLS LAST, name LIMIT 100')
    .catch(() => ({ rows: [] }));
  return rows;
}

export async function GET(req) {
  const g = await ownerGate(req);
  if (g.res) return g.res;
  await ensure();
  const [updates, settings, gs] = await Promise.all([listBotUpdates(), getUpdateSettings(), guilds()]);
  return NextResponse.json({ ok: true, updates, settings, guilds: gs });
}

export async function POST(req) {
  const g = await ownerGate(req);
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  await ensure();
  await ensureBotUpdates();
  const audit = (op, summary) => q(
    'INSERT INTO admin_audit(op,actor_id,actor_name,summary) VALUES($1,$2,$3,$4)',
    [op, g.s.user.id, g.s.user.name || null, summary]).catch(() => {});

  if (b.op === 'channels') {
    const gid = String(b.guild_id || '');
    if (!/^\d{5,25}$/.test(gid)) return bad('اختر سيرفر الأول.');
    const chs = await getChannels(gid);
    if (!Array.isArray(chs)) return bad('مقدرتش أجيب رومات السيرفر — اتأكد إن البوت فيه.', 502);
    const channels = chs
      .filter((c) => c.type === 0 || c.type === 5)
      .sort((a, z) => (a.position || 0) - (z.position || 0))
      .map((c) => ({ id: c.id, name: c.name, type: c.type }));
    return NextResponse.json({ ok: true, channels });
  }

  if (b.op === 'save_settings') {
    const guild_id = String(b.guild_id || ''), channel_id = String(b.channel_id || '');
    if (!/^\d{5,25}$/.test(guild_id) || !/^\d{5,25}$/.test(channel_id)) return bad('اختر السيرفر وروم الإشعارات.');
    const chs = await getChannels(guild_id);
    const ch = Array.isArray(chs) ? chs.find((c) => c.id === channel_id && (c.type === 0 || c.type === 5)) : null;
    if (!ch) return bad('الروم ده مش موجود في السيرفر أو مش روم نصي.', 404);
    const settings = { guild_id, channel_id, channel_name: ch.name };
    await saveUpdateSettings(settings);
    await audit('bot_update_channel', `ضبط روم إشعارات تحديثات البوت على #${ch.name}`);
    return NextResponse.json({ ok: true, settings });
  }

  const publishRow = async (row) => {
    const settings = await getUpdateSettings();
    if (!settings.channel_id) return { error: 'اختر روم الإشعارات واحفظها الأول قبل النشر.' };
    const sent = await sendMessage(settings.channel_id, {
      embeds: [updateEmbed(shapeUpdate(row))],
      allowed_mentions: { parse: [] },
    });
    if (!sent.ok) return { error: `فشل النشر في روم الإشعارات: ${sent.error}` };
    const { rows } = await q(
      `UPDATE bot_updates SET status='published', channel_id=$1, message_id=$2,
         published_at=NOW(), updated_at=NOW() WHERE id=$3 RETURNING *`,
      [settings.channel_id, sent.data?.id || null, row.id]);
    await audit('bot_update_publish', `نشر تحديث البوت «${row.title}» في روم الإشعارات`);
    return { row: shapeUpdate(rows[0]) };
  };

  if (b.op === 'save') {
    const n = normalizeUpdate(b);
    if (n.error) return bad(n.error);
    const id = Number(b.id) || null;
    let row;
    if (id) {
      const { rows } = await q(
        `UPDATE bot_updates SET title=$1, description=$2, version=$3, added=$4::jsonb,
           changed=$5::jsonb, removed=$6::jsonb, updated_at=NOW() WHERE id=$7 RETURNING *`,
        [n.title, n.description, n.version, JSON.stringify(n.added),
         JSON.stringify(n.changed), JSON.stringify(n.removed), id]);
      if (!rows[0]) return bad('التحديث مش موجود', 404);
      row = rows[0];
      await audit('bot_update_edit', `تعديل تحديث البوت «${n.title}»`);
    } else {
      const { rows } = await q(
        `INSERT INTO bot_updates(title,description,version,added,changed,removed,created_by)
         VALUES($1,$2,$3,$4::jsonb,$5::jsonb,$6::jsonb,$7) RETURNING *`,
        [n.title, n.description, n.version, JSON.stringify(n.added),
         JSON.stringify(n.changed), JSON.stringify(n.removed), g.s.user.id]);
      row = rows[0];
      await audit('bot_update_create', `إنشاء مسودة تحديث البوت «${n.title}»`);
    }
    if (b.publish === true) {
      const p = await publishRow(row);
      if (p.error) return NextResponse.json({ ok: false, error: p.error, update: shapeUpdate(row) }, { status: 502 });
      return NextResponse.json({ ok: true, update: p.row, published: true });
    }
    return NextResponse.json({ ok: true, update: shapeUpdate(row) });
  }

  if (b.op === 'publish' || b.op === 'delete') {
    const id = Number(b.id);
    if (!Number.isFinite(id) || id <= 0) return bad('معرّف غير صالح');
    if (b.op === 'delete') {
      const { rows } = await q('DELETE FROM bot_updates WHERE id=$1 RETURNING title', [id]);
      if (!rows[0]) return bad('التحديث مش موجود', 404);
      await audit('bot_update_delete', `حذف تحديث البوت «${rows[0].title}»`);
      return NextResponse.json({ ok: true });
    }
    const { rows } = await q('SELECT * FROM bot_updates WHERE id=$1', [id]);
    if (!rows[0]) return bad('التحديث مش موجود', 404);
    const p = await publishRow(rows[0]);
    if (p.error) return bad(p.error, 502);
    return NextResponse.json({ ok: true, update: p.row, published: true });
  }

  return bad('عملية غير معروفة');
}
