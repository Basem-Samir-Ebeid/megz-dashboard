import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/platform';
import { enqueueBotCommand } from '@/lib/botCommands';
import { ensureAgency } from '@/lib/agency';
import { sanitizePlan, planPrompt, parsePlanJson } from '@/lib/aiPlan';

export const dynamic = 'force-dynamic';
// توليد الخطة ممكن ياخد أكتر من حد الدالة الافتراضي في Vercel.
export const maxDuration = 60;

// باني السيرفر بالذكاء الاصطناعي: وصف بالمصري ← Gemini (نفس نمط مفتاح البوت:
// OpenAI-compatible + AI_API_KEY من البيئة بس، بس هنا على الداشبورد في Vercel)
// ← خطة JSON متنضفة بحدود صارمة ← معاينة + توكن تأكيد ← تطبيق بالدمج عبر
// طابور أوامر البوت (إنشاء الناقص فقط، مفيش حذف أبدًا).
const AI_BASE = 'https://generativelanguage.googleapis.com/v1beta/openai';
const DAILY_GENERATES = 10;
// أسماء موديلات Gemini الحالية على الـ Developer API (ديسمبر 2026):
// gemini-2.5-flash اتقاعد 1 ديسمبر وبيتوجّه تلقائيًا لـ gemini-3.5-flash-lite،
// و«gemini-4-hydrogen» مش اسم موديل موثّق عند Google أصلًا فكان بيوقع الطلب.
// السلسلة بتتجرّب بالترتيب وأي فشل (404/مهلة/شبكة) بيعدّي للموديل اللي بعده.
const DEFAULT_MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.5-flash'];

export async function GET(req, { params }) {
  params = await params;
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  const cmdId = new URL(req.url).searchParams.get('cmd');
  if (!cmdId || !/^\d+$/.test(cmdId)) return bad('أمر غير صالح');
  const { rows } = await q(
    'SELECT id, kind, status, result FROM bot_commands WHERE id=$1 AND guild_id=$2 AND kind=$3',
    [cmdId, params.id, 'ai_server_apply']);
  if (!rows[0]) return bad('الأمر مش موجود', 404);
  return NextResponse.json({ ok: true, command: rows[0] });
}

export async function POST(req, { params }) {
  params = await params;
  // بدون section: المديرين بس — والبوت بيتحقق كمان إن المنفّذ Administrator/المالك.
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  await ensureAgency();
  const gid = params.id;
  const user = g.session.user;

  if (body.action === 'generate') {
    const description = String(body.description || '').trim().slice(0, 1500);
    if (description.length < 10) return bad('اوصف سيرفرك بجملة أو اتنين على الأقل (نوعه، أقسامه، رتب الإدارة…).');
    const key = String(process.env.AI_API_KEY || '').trim();
    if (!key) {
      return bad('ميزة البناء بالذكاء الاصطناعي مش مفعّلة على الداشبورد لسه: المالك لازم يحط AI_API_KEY (نفس مفتاح Gemini بتاع البوت) في متغيرات بيئة Vercel ويعمل Redeploy.', 503);
    }
    // حد يومي لكل سيرفر عشان حصة Gemini المجانية ما تخلصش من سيرفر واحد
    const { rows: [use] } = await q(
      `INSERT INTO ai_builder_uses(guild_id, day, generates) VALUES($1, CURRENT_DATE, 1)
       ON CONFLICT (guild_id, day) DO UPDATE SET generates = ai_builder_uses.generates + 1
       RETURNING generates`, [gid]);
    if (use.generates > DAILY_GENERATES) {
      return bad(`وصلت لحد التوليد اليومي (${DAILY_GENERATES} مرات) — جرّب بكرة.`, 429);
    }
    const { system, user: userMsg } = planPrompt(description);
    // لو المالك ضابط AI_MODEL بنفسه بنحترمه لوحده؛ غير كده سلسلة الافتراضي.
    const envModel = String(process.env.AI_MODEL || '').trim().slice(0, 100);
    const models = envModel ? [envModel] : DEFAULT_MODELS;
    let raw = null;
    let lastStatus = 0;
    let lastModel = models[0];
    let lastErr = '';
    const base = String(process.env.AI_BASE_URL || AI_BASE).trim().replace(/\/+$/, '');
    for (const model of models) {
      lastModel = model;
      try {
        // نفس شكل طلب البوت المثبت في aichatCore.complete: من غير
        // response_format (طبقة التوافق بتاعة Gemini مش دايمًا بتقبله).
        const r = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
          body: JSON.stringify({
            model,
            messages: [{ role: 'system', content: system }, { role: 'user', content: userMsg }],
            max_tokens: 3000, temperature: 0.7,
          }),
          signal: AbortSignal.timeout(25000),
        });
        if (r.ok) {
          const j = await r.json().catch(() => null);
          raw = j?.choices?.[0]?.message?.content || null;
          if (raw) break;
          lastErr = 'empty-response';
          continue;
        }
        lastStatus = r.status;
        lastErr = `HTTP ${r.status}`;
        // 401/403 = مفتاح مرفوض و429 = حصة: تبديل الموديل مش هيصلّحهم.
        if (r.status === 401 || r.status === 403 || r.status === 429) break;
        // غير كده (404 اسم موديل، 400، 5xx): جرّب الموديل اللي بعده.
      } catch (e) {
        // مهلة/شبكة في محاولة واحدة ما توقّعش السلسلة كلها.
        lastErr = e?.name === 'TimeoutError' ? 'timeout' : 'network';
        console.error('ai-builder model attempt failed', model, lastErr);
      }
    }
    if (raw == null) {
      // التوليد فشل: رجّع محاولة اليوم عشان ما تتحسبش على السيرفر.
      await q(
        `UPDATE ai_builder_uses SET generates = GREATEST(generates - 1, 0)
         WHERE guild_id=$1 AND day=CURRENT_DATE`, [gid]).catch(() => {});
      return bad(lastStatus === 429
        ? 'حصة Gemini خلصت مؤقتًا — جرّب بعد شوية.'
        : lastStatus === 401 || lastStatus === 403
          ? 'مفتاح Gemini مرفوض — راجع AI_API_KEY في متغيرات بيئة Vercel.'
          : `معرفتش أولّد الخطة (آخر موديل «${lastModel}»: ${lastErr || 'unknown'}) — جرّب تاني بعد شوية.`, 502);
    }
    const plan = sanitizePlan(parsePlanJson(raw));
    if (!plan) return bad('الموديل مرجعش خطة صالحة — جرّب توصف السيرفر بشكل أوضح.', 502);
    const token = crypto.randomBytes(24).toString('hex');
    await q(
      `INSERT INTO ai_builder_previews(token, guild_id, user_id, plan, expires_at)
       VALUES($1,$2,$3,$4,NOW() + INTERVAL '10 minutes')`,
      [token, gid, user.id, JSON.stringify(plan)]);
    await logActivity(gid, user, 'ai_builder', `توليد خطة سيرفر بالذكاء الاصطناعي (${plan.counts.channels} روم، ${plan.counts.roles} رتبة)`);
    return NextResponse.json({ ok: true, plan, token, confirm_window_seconds: 600 });
  }

  if (body.action === 'apply') {
    const token = String(body.token || '');
    // التوكن بيستهلك ذرّيًا: نفس المستخدم والسيرفر، ولسه في نافذة التأكيد.
    // الخطة بتتاخد من قاعدة البيانات زي ما اتعرضت بالظبط — العميل مبيبعتش خطة.
    const { rows } = await q(
      `UPDATE ai_builder_previews SET used=TRUE
       WHERE token=$1 AND guild_id=$2 AND user_id=$3 AND used=FALSE AND expires_at > NOW()
       RETURNING plan`, [token, gid, user.id]);
    if (!rows[0]) return bad('انتهت مهلة التأكيد (10 دقائق) — ولّد الخطة من جديد وأكّدها.');
    const plan = sanitizePlan(rows[0].plan);
    if (!plan) return bad('الخطة المحفوظة غير صالحة — ولّد من جديد.');
    const cmdId = await enqueueBotCommand(gid, 'ai_server_apply',
      { title: plan.title, roles: plan.roles, categories: plan.categories },
      user.id, user.name || null);
    await q(
      `INSERT INTO ai_builder_uses(guild_id, day, applies) VALUES($1, CURRENT_DATE, 1)
       ON CONFLICT (guild_id, day) DO UPDATE SET applies = ai_builder_uses.applies + 1`, [gid]).catch(() => {});
    await logActivity(gid, user, 'ai_builder', `تطبيق خطة «${plan.title}» بالدمج (إنشاء الناقص فقط)`);
    return NextResponse.json({ ok: true, command_id: cmdId });
  }

  return bad('إجراء غير معروف');
}
