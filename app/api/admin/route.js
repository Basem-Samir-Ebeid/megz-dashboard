import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { getSession } from '@/lib/session';
import { q, ensure, pool } from '@/lib/db';
import { getAdminRole, canDoOp, ADMIN_ROLES } from '@/lib/adminRoles';
import { SVC } from '@/lib/schema';
import { activate, queueSubRole, dmCustomer } from '@/lib/subs';
import { onPaymentApproved } from '@/lib/refshare';
import { gateOk } from '@/lib/adminGate';
import { normCode, releaseCoupon } from '@/lib/coupons';
import { botRaw, getUsers, getChannels } from '@/lib/discord';
import { credit, getWallet, ledger, reversePurchase } from '@/lib/coins';
import { enqueueBotCommand, enqueueWebhookEvent } from '@/lib/botCommands';
import { buildDbBackup, createStoredBackup } from '@/lib/backup';
import { ensureAdminExtra, segmentGuilds, SEGMENTS } from '@/lib/adminExtra';
import { notifyConfig } from '@/lib/notify';

export const dynamic = 'force-dynamic';

const bad = (error, status = 400) => NextResponse.json({ error }, { status });
const KEYS = Object.keys(SVC).filter((k) => !SVC[k].soon);
const int = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const str = (v, max) => String(v ?? '').trim().slice(0, max);


// حساب الاسترداد من الدفع الأصلي اللي غطّى الفترة غير المستخدمة (مش سعر الخطة الحالي):
// كوبون 50% على خطة 200 = دفع 100، فالاسترداد من الـ100. التجريبي/المنح بلا دفع = صفر نقدي.
async function refundCalc(run, gid) {
  const { rows: [r] } = await run(
    `SELECT s.plan_id, s.expires_at, s.suspended_at, s.suspended_remaining_s, p.name AS plan_name, g.name AS guild_name
     FROM subscriptions s LEFT JOIN plans p ON p.id=s.plan_id LEFT JOIN bot_guilds g ON g.guild_id=s.guild_id
     WHERE s.guild_id=$1`, [gid]);
  if (!r) return null;
  const remainS = r.suspended_at ? Number(r.suspended_remaining_s) || 0
    : Math.max(0, (new Date(r.expires_at).getTime() - Date.now()) / 1000);
  const remainingDays = Math.floor(remainS / 86400);
  const { rows: [pay] } = await run(
    `SELECT COALESCE(rc.amount, r.amount_num) AS paid, r.days
     FROM payment_requests r LEFT JOIN payment_receipts rc ON rc.payment_id = r.id
     WHERE r.guild_id=$1 AND r.status='approved' ORDER BY r.decided_at DESC NULLS LAST, r.id DESC LIMIT 1`, [gid]).catch(() => ({ rows: [] }));
  const paid = Number(pay?.paid) || 0;
  const paidDays = Number(pay?.days) || 0;
  const amount = paid > 0 && paidDays > 0
    ? Math.round(Math.min(paid, (paid / paidDays) * remainingDays) * 100) / 100 : 0;
  return { ...r, remainingDays, amount, paid, paidDays };
}

export async function POST(req) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return bad('forbidden', 403);
  const s = await getSession();
  if (!s) return bad('للمالك فقط', 403);
  const role = await getAdminRole(s.user.id);
  if (!role) return bad('للمالك فقط', 403);
  // المالك: بوابة كلمة السر زي ما هي. المشرف/المشاهد: الدور في admin_roles يكفي.
  if (role === 'owner' && !(await gateOk(s.id))) return bad('سجّل دخول Admin الأول', 401);
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  if (!canDoOp(role, b.op)) return bad('صلاحيتك في اللوحة ما تسمحش بالعملية دي', 403);
  await ensure();

  // سجل عمليات الأدمن: كل عملية تعديل ناجحة بتتسجل (مين عمل إيه وإمتى) — القراءات مش بتتسجل
  let audit = null;
  const logAudit = async (op, summary) => {
    await q('INSERT INTO admin_audit(op,actor_id,actor_name,summary) VALUES($1,$2,$3,$4)',
      [op, s.user.id, s.user.name || null, summary || '']).catch(() => {});
  };

  switch (b.op) {
    case 'save_plan': {
      const features = (Array.isArray(b.features) ? b.features : []).filter((f) => f === '*' || KEYS.includes(f));
      const pnum = Number(b.price_num);
      const vals = [str(b.name, 60) || 'خطة', str(b.description, 300), str(b.price, 60), int(b.duration_days, 1, 3650, 30), features, int(b.sort, 0, 999, 0), b.active !== false, /^\d{17,20}$/.test(String(b.role_id || '')) ? String(b.role_id) : '',
        b.period === 'year' ? 'year' : 'month', Number.isFinite(pnum) && pnum > 0 ? pnum : null, b.highlighted === true];
      if (b.id) await q('UPDATE plans SET name=$2,description=$3,price=$4,duration_days=$5,features=$6,sort=$7,active=$8,role_id=$9,period=$10,price_num=$11,highlighted=$12 WHERE id=$1', [Number(b.id), ...vals]);
      else await q('INSERT INTO plans(name,description,price,duration_days,features,sort,active,role_id,period,price_num,highlighted) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)', vals);
      audit = `${b.id ? 'تعديل' : 'إضافة'} خطة «${vals[0]}»`;
      break;
    }
    case 'delete_plan':
      await q('DELETE FROM plans WHERE id=$1', [Number(b.id)]);
      await q('DELETE FROM subscriptions WHERE plan_id=$1', [Number(b.id)]);
      audit = `حذف خطة #${Number(b.id)}`;
      break;
    case 'save_services': {
      const list = (Array.isArray(b.premium_services) ? b.premium_services : []).filter((k) => KEYS.includes(k));
      const disabled = (Array.isArray(b.disabled_services) ? b.disabled_services : []).filter((k) => KEYS.includes(k));
      await q("INSERT INTO platform_settings(key,value) VALUES('premium_services',$1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value", [JSON.stringify(list)]);
      await q("INSERT INTO platform_settings(key,value) VALUES('all_premium',$1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value", [JSON.stringify(!!b.all_premium)]);
      await q("INSERT INTO platform_settings(key,value) VALUES('disabled_services',$1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value", [JSON.stringify(disabled)]);
      audit = `تحديث الخدمات المدفوعة (${list.length} خدمة${b.all_premium ? ' + وضع الكل بإشتراك' : ''}، ${disabled.length} معطّلة عامًا)`;
      break;
    }
    case 'save_settings':
      for (const [k, max] of [['daily_checkin_amount', 10], ['contact_link', 300], ['contact_text', 200], ['instapay_number', 40], ['instapay_name', 80], ['instapay_note', 300], ['notify_user_id', 30], ['notify_channel_id', 30], ['reminder_channel_id', 30], ['support_guild_id', 30], ['subscriber_role_id', 30], ['maintenance_msg', 300], ['announce_guild_id', 30], ['announce_channel_id', 30], ['revenue_goal', 12]]) {
        if (b[k] === undefined) continue;
        await q('INSERT INTO platform_settings(key,value) VALUES($1,$2) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value', [k, JSON.stringify(str(b[k], max))]);
      }
      if (b.maintenance_on !== undefined) {
        await q("INSERT INTO platform_settings(key,value) VALUES('maintenance_on',$1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value", [JSON.stringify(!!b.maintenance_on)]);
      }
      if (b.announce_autocreate !== undefined) {
        await q("INSERT INTO platform_settings(key,value) VALUES('announce_autocreate',$1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value", [JSON.stringify(!!b.announce_autocreate)]);
      }
      audit = `تحديث إعدادات المنصة${b.maintenance_on !== undefined ? ` — الصيانة ${b.maintenance_on ? 'مفعّلة' : 'مقفولة'}` : ''}`;
      break;
    case 'approve_payment': {
      const { rows: [r] } = await q("SELECT * FROM payment_requests WHERE id=$1 AND status='pending'", [Number(b.id)]);
      if (!r) return bad('الطلب مش موجود أو اتراجع قبل كده');
      const days = int(b.days, 1, 3650, r.days || 30);
      if (!(await q('SELECT 1 FROM plans WHERE id=$1', [r.plan_id])).rowCount) return bad('الخطة اتحذفت');
      await activate(r.guild_id, r.plan_id, days, `instapay:${r.id}:${s.user.id}`);
      await queueSubRole(r.user_id, r.guild_id, r.plan_id);
      const parsed = parseFloat(String(r.amount_text || '').replace(/[^\d.]/g, ''));
      const amt = b.amount === '' || b.amount == null ? (Number.isFinite(parsed) ? parsed : null) : Math.max(0, Math.min(1e7, Number(b.amount) || 0));
      await ensureAdminExtra().catch(() => {});
      const genToken = crypto.randomBytes(18).toString('hex');
      // الرابط بيتبعت بالرمز المخزّن فعلًا بس — لو التحديث بالرمز فشل والبديل نجح،
      // مفيش رابط إيصال في الرسالة (رسالة التفعيل العادية بتتبعت زي ما هي)
      let receiptToken = null;
      try {
        const { rows: [up] } = await q("UPDATE payment_requests SET status='approved', decided_at=NOW(), decided_by=$2, days=$3, note=$4, amount_num=$5, receipt_token=COALESCE(receipt_token,$6) WHERE id=$1 RETURNING receipt_token", [r.id, s.user.id, days, str(b.note, 200), amt, genToken]);
        receiptToken = up?.receipt_token || null;
      } catch {
        await q("UPDATE payment_requests SET status='approved', decided_at=NOW(), decided_by=$2, days=$3, note=$4, amount_num=$5 WHERE id=$1", [r.id, s.user.id, days, str(b.note, 200), amt]);
      }
      if (receiptToken) {
        // لقطة إيصال ثابتة بالمبلغ المعتمد (شامل أي تعديل يدوي) — ما تتأثرش بتصفير/مسح لاحق
        await q(`INSERT INTO payment_receipts(token,payment_id,guild_id,guild_name,user_name,plan_name,days,amount,amount_text,coupon_code,discount_pct,reference,created_at,decided_at,expires_at)
          SELECT $1, r.id, r.guild_id, g.name, r.user_name, p.name, $3, $4, r.amount_text, r.coupon_code, r.discount_pct, r.reference, r.created_at, NOW(), s.expires_at
          FROM payment_requests r LEFT JOIN plans p ON p.id=r.plan_id LEFT JOIN bot_guilds g ON g.guild_id=r.guild_id
          LEFT JOIN subscriptions s ON s.guild_id=r.guild_id WHERE r.id=$2
          ON CONFLICT (token) DO NOTHING`, [receiptToken, r.id, days, amt]).catch(() => {});
      }
      audit = `موافقة على طلب دفع #${r.id} (سيرفر ${r.guild_id}، ${days} يوم)`;
      // الكوبون اتحسب عند الحجز وقت تقديم الطلب؛ الطلبات القديمة قبل الحجز بتتحسب هنا
      if (r.coupon_code && !r.coupon_reserved) await q('UPDATE coupons SET used_count = used_count + 1 WHERE code=$1', [r.coupon_code]).catch(() => {});
      // رسالة خاصة للعميل (لو الخاص مقفول منتجاهل بهدوء)
      try {
        const { rows: [ex] } = await q('SELECT s.expires_at, p.name AS plan_name FROM subscriptions s LEFT JOIN plans p ON p.id=s.plan_id WHERE s.guild_id=$1', [r.guild_id]);
        if (ex && /^\d{17,20}$/.test(String(r.user_id))) {
          const dm = await botRaw('POST', '/users/@me/channels', { recipient_id: String(r.user_id) });
          if (dm.ok && dm.data?.id) {
            const end = new Date(ex.expires_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Cairo' });
            const host = req.headers.get('host');
            const receiptUrl = host ? `https://${host}/receipt/${receiptToken}` : '';
            const content = `🎉 اشتراكك اتفعّل! شكراً ليك 💜\nالخطة: **${ex.plan_name || '—'}**\nمستمر لحد: **${end}**${receiptUrl ? `\n🧾 إيصالك: ${receiptUrl}` : ''}\nلو احتجت أي مساعدة كلّمنا في أي وقت.`;
            await botRaw('POST', `/channels/${dm.data.id}/messages`, { content });
          }
        }
      } catch {}
      // إحالة الاشتراكات: تطبيق أرصدة السيرفر المعلّقة + مكافأة المُحيل على أول دفع معتمد.
      // أي فشل هنا مش بيأثر على اعتماد الدفع نفسه أبدًا.
      await onPaymentApproved(r.guild_id).catch(() => {});
      break;
    }
    case 'reject_payment': {
      const { rows: [rj] } = await q("UPDATE payment_requests SET status='rejected', decided_at=NOW(), decided_by=$2, note=$3 WHERE id=$1 AND status='pending' RETURNING user_id, coupon_code, coupon_reserved", [Number(b.id), s.user.id, str(b.note, 200)]);
      if (rj) {
        if (rj.coupon_code && rj.coupon_reserved) await releaseCoupon(rj.coupon_code);
        audit = `رفض طلب دفع #${Number(b.id)}`;
        const why = str(b.note, 200);
        await dmCustomer(rj.user_id, `⚠️ للأسف مقدرناش نفعّل اشتراكك بالطلب ده.${why ? `\nالسبب: ${why}` : ''}\nتقدر تبعت طلب جديد من صفحة الاشتراك مع إيصال واضح، أو كلّمنا لو محتاج مساعدة.`);
      }
      break;
    }
    case 'clear_payments':
      await q('DELETE FROM payment_requests');
      audit = 'مسح كل طلبات الدفع';
      break;
    case 'reset_revenue':
      // بنصفّر المبالغ بس (0 مش NULL عشان الـ backfill في ensure ما يرجّعهاش)
      await q("UPDATE payment_requests SET amount_num=0 WHERE status='approved'");
      audit = 'تصفير مبالغ الإيرادات';
      break;
    case 'grant_user': {
      const uid = str(b.user_id, 25);
      if (!/^\d{17,20}$/.test(uid)) return bad('ID المستخدم غلط');
      const mode = b.mode === 'deny' ? 'deny' : 'allow';
      const list = (Array.isArray(b.services) ? b.services : []).filter((f) => f === '*' || KEYS.includes(f));
      const services = list.length ? list : ['*'];
      const days = b.days === '' || b.days == null ? null : int(b.days, 1, 3650, 30);
      await q(
        `INSERT INTO user_grants(user_id,mode,services,expires_at,note,granted_by)
         VALUES($1,$2,$3,CASE WHEN $4::int IS NULL THEN NULL ELSE NOW()+make_interval(days => $4::int) END,$5,$6)
         ON CONFLICT (user_id) DO UPDATE SET mode=EXCLUDED.mode, services=EXCLUDED.services, expires_at=EXCLUDED.expires_at, note=EXCLUDED.note, granted_by=EXCLUDED.granted_by`,
        [uid, mode, services, days, str(b.note, 120), s.user.id]);
      audit = `صلاحية ${mode === 'deny' ? 'منع' : 'سماح'} للمستخدم ${uid}`;
      break;
    }
    case 'revoke_user':
      await q('DELETE FROM user_grants WHERE user_id=$1', [str(b.user_id, 25)]);
      audit = `حذف صلاحية المستخدم ${str(b.user_id, 25)}`;
      break;
    case 'grant': {
      const gid = str(b.guild_id, 25);
      if (!/^\d{17,20}$/.test(gid)) return bad('ID السيرفر غلط');
      const days = int(b.days, 1, 3650, 30);
      if (!(await q('SELECT 1 FROM plans WHERE id=$1', [Number(b.plan_id)])).rowCount) return bad('الخطة مش موجودة');
      await q(
        `INSERT INTO subscriptions(guild_id,plan_id,expires_at,granted_by) VALUES($1,$2,NOW()+make_interval(days => $3),$4)
         ON CONFLICT (guild_id) DO UPDATE SET plan_id=EXCLUDED.plan_id, expires_at=EXCLUDED.expires_at, granted_by=EXCLUDED.granted_by`,
        [gid, Number(b.plan_id), days, `admin:${s.user.id}`]);
      audit = `منح اشتراك (خطة #${Number(b.plan_id)}، ${days} يوم) للسيرفر ${gid}`;
      break;
    }
    case 'revoke':
      await q('DELETE FROM subscriptions WHERE guild_id=$1', [str(b.guild_id, 25)]);
      audit = `إلغاء اشتراك السيرفر ${str(b.guild_id, 25)}`;
      break;
    case 'gen_codes': {
      const n = int(b.count, 1, 50, 1), days = int(b.days, 1, 3650, 30);
      const trial = b.kind === 'trial';
      const cexp = b.expires_days === '' || b.expires_days == null ? null : int(b.expires_days, 1, 3650, 30);
      const cnote = str(b.note, 80);
      if (!(await q('SELECT 1 FROM plans WHERE id=$1', [Number(b.plan_id)])).rowCount) return bad('الخطة مش موجودة');
      const codes = [];
      for (let i = 0; i < n; i++) {
        const c = `MEGZ-${crypto.randomBytes(2).toString('hex')}-${crypto.randomBytes(2).toString('hex')}-${crypto.randomBytes(2).toString('hex')}`.toUpperCase();
        await q("INSERT INTO codes(code,plan_id,days,kind,note,expires_at) VALUES($1,$2,$3,$4,$5,CASE WHEN $6::int IS NULL THEN NULL ELSE NOW()+make_interval(days => $6::int) END)", [c, Number(b.plan_id), days, trial ? 'trial' : 'paid', cnote, cexp]);
        codes.push(c);
      }
      await logAudit('gen_codes', `توليد ${n} كود ${trial ? 'تجريبي' : 'اشتراك'} (خطة #${Number(b.plan_id)}، ${days} يوم)`);
      return NextResponse.json({ ok: true, codes });
    }
    case 'leave_guild': {
      const gid = str(b.guild_id, 25);
      if (!/^\d{17,20}$/.test(gid)) return bad('ID السيرفر غلط');
      const { rows: [g] } = await q('SELECT name FROM bot_guilds WHERE guild_id=$1', [gid]);
      if (!g) return bad('البوت مش في السيرفر ده');
      if ((await q("SELECT 1 FROM guild_leave_requests WHERE guild_id=$1 AND status IN ('pending','running')", [gid])).rowCount) return bad('في طلب خروج لسه بيتنفّذ للسيرفر ده');
      await q('INSERT INTO guild_leave_requests(guild_id,guild_name,requested_by) VALUES($1,$2,$3)', [gid, g.name, s.user.id]);
      await q("INSERT INTO audit_log(guild_id,user_id,service,action) VALUES($1,$2,'owner',$3)", [gid, s.user.id, 'leave_guild']).catch(() => {});
      audit = `طلب إخراج البوت من سيرفر «${g.name}»`;
      break;
    }
    case 'save_coupon': {
      const code = normCode(b.code);
      if (code.length < 3) return bad('الكود لازم 3 حروف/أرقام على الأقل');
      const pct = int(b.percent, 1, 100, 0);
      if (!pct) return bad('نسبة الخصم من 1 لـ 100');
      const pid = b.plan_id === '' || b.plan_id == null ? null : Number(b.plan_id);
      const mx = b.max_uses === '' || b.max_uses == null ? null : int(b.max_uses, 1, 1000000, 1);
      const ed = b.expires_days === '' || b.expires_days == null ? null : int(b.expires_days, 1, 3650, 30);
      if ((await q('SELECT 1 FROM coupons WHERE code=$1', [code])).rowCount) return bad('الكود موجود بالفعل');
      await q("INSERT INTO coupons(code,percent,plan_id,max_uses,expires_at,note) VALUES($1,$2,$3,$4,CASE WHEN $5::int IS NULL THEN NULL ELSE NOW()+make_interval(days => $5::int) END,$6)", [code, pct, pid, mx, ed, str(b.note, 80)]);
      audit = `إنشاء كوبون ${code} (${pct}%)`;
      break;
    }
    case 'toggle_coupon':
      await q('UPDATE coupons SET active = NOT active WHERE code=$1', [normCode(b.code)]);
      audit = `تبديل حالة كوبون ${normCode(b.code)}`;
      break;
    case 'delete_coupon':
      await q('DELETE FROM coupons WHERE code=$1', [normCode(b.code)]);
      audit = `حذف كوبون ${normCode(b.code)}`;
      break;
    case 'delete_code':
      await q('DELETE FROM codes WHERE code=$1', [str(b.code, 40)]);
      audit = `حذف كود ${str(b.code, 40)}`;
      break;
    case 'create_announcement': {
      const title = str(b.title, 120);
      const body = str(b.body, 2000);
      if (!title) return bad('اكتب عنوان الإعلان');
      const sendAt = b.send_at ? new Date(b.send_at) : null;
      const scheduled = sendAt && Number.isFinite(sendAt.getTime()) && sendAt.getTime() > Date.now() + 60000;
      if (scheduled) {
        await q("INSERT INTO platform_announcements(title,body,created_by,status,send_at) VALUES($1,$2,$3,'scheduled',$4)", [title, body, s.user.id, sendAt.toISOString()]);
        audit = `إعلان مجدول: «${title}» (${sendAt.toISOString()})`;
        await logAudit('create_announcement', audit);
        return NextResponse.json({ ok: true, scheduled: true });
      }
      const { rows: [a] } = await q('INSERT INTO platform_announcements(title,body,created_by) VALUES($1,$2,$3) RETURNING id', [title, body, s.user.id]);
      // الإرسال بيتم عن طريق البوت: أمر بثّ في bot_commands (guild_id فاضي = كل السيرفرات)
      await enqueueBotCommand('', 'announcement', { announcement_id: a.id, title, body }, s.user.id, s.user.name || null);
      // أحداث ويبهوك لكل سيرفر معروف (البوت بيوصّلها للويبهوكات المشتركة في announcement)
      try {
        const { rows: gs } = await q('SELECT guild_id FROM bot_guilds');
        for (const g of gs) await enqueueWebhookEvent(g.guild_id, 'announcement', { announcement_id: a.id, title, body });
      } catch { /* الويبهوكات إضافية، متوقفش إنشاء الإعلان */ }
      audit = `إعلان جديد: «${title}»`;
      break;
    }
    case 'dm_owner': {
      const gid = str(b.guild_id, 25);
      if (!/^\d{17,20}$/.test(gid)) return bad('البوت مش في السيرفر ده');
      const { rows: [g] } = await q('SELECT name FROM bot_guilds WHERE guild_id=$1', [gid]);
      if (!g) return bad('البوت مش في السيرفر ده');
      const body = str(b.body, 2000);
      if (!body) return bad('اكتب نص الرسالة');
      await enqueueBotCommand(gid, 'dm_owner', { body }, s.user.id, s.user.name || null);
      audit = `رسالة خاصة لمالك سيرفر «${g.name}»`;
      break;
    }
    case 'db_backup': {
      try {
        const { jsonString, tableCount } = await buildDbBackup();
        await logAudit('db_backup', `تنزيل نسخة احتياطية من البيانات (${tableCount} جدول)`);
        const date = new Date().toISOString().slice(0, 10);
        return new NextResponse(jsonString, { headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="megz-backup-${date}.json"` } });
      } catch { return bad('فشل إنشاء النسخة', 500); }
    }
    case 'create_backup': {
      // نسخة مخزنة في backup_exports (نفس تخزين الكرون الأسبوعي) — بتظهر في تبويب «النسخ الاحتياطي»
      try {
        const bk = await createStoredBackup();
        await logAudit('create_backup', `إنشاء نسخة احتياطية مخزنة (#${bk.id}، ${bk.tableCount} جدول، ${Math.max(1, Math.round(bk.size / 1024))} KB)`);
        return NextResponse.json({ ok: true, id: bk.id, size_bytes: bk.size });
      } catch { return bad('فشل إنشاء النسخة', 500); }
    }
    case 'restart_bot': {
      // البوت بينفّذها من bridge: بيعلّم الأمر «تم» وبيخرج خروج نضيف، والواتش دوج بيرجّعه
      await enqueueBotCommand('', 'restart_bot', {}, s.user.id, s.user.name || null);
      audit = 'طلب إعادة تشغيل البوت من اللوحة';
      break;
    }
    case 'delete_announcement':
      await q('DELETE FROM platform_announcements WHERE id=$1', [Number(b.id)]);
      audit = `حذف إعلان #${Number(b.id)}`;
      break;
    case 'guild_channels': {
      // قراءة بس (مش بتتسجل): الرومات النصية بتاعة سيرفر معين — لاختيار روم إعلانات الأدمن
      const gid = str(b.guild_id, 25);
      if (!/^\d{17,20}$/.test(gid)) return bad('ID السيرفر غلط');
      const chs = await getChannels(gid).catch(() => null);
      if (!Array.isArray(chs)) return bad('مقدرتش أجيب رومات السيرفر — اتأكد إن البوت لسه موجود فيه');
      return NextResponse.json({ ok: true, channels: chs.filter((c) => c.type === 0).sort((a, b2) => (a.position || 0) - (b2.position || 0)).map((c) => ({ id: c.id, name: c.name })) });
    }
    case 'coins_users': {
      const { rows } = await q(`SELECT u.user_id, u.name, u.avatar, COALESCE(w.balance,0) AS balance, COALESCE(w.frozen,false) AS frozen, (w.user_id IS NOT NULL) AS has_wallet
        FROM (SELECT user_id, name, avatar FROM dashboard_users UNION ALL SELECT user_id, NULL, NULL FROM coin_wallets WHERE user_id NOT IN (SELECT user_id FROM dashboard_users)) u
        LEFT JOIN coin_wallets w ON w.user_id=u.user_id ORDER BY COALESCE(w.balance,0) DESC, u.name LIMIT 500`);
      const need = rows.filter((r) => !r.name).slice(0, 40).map((r) => r.user_id);
      const us = need.length ? await getUsers(need).catch(() => ({})) : {};
      const out = rows.map((r) => {
        const d = us[r.user_id]; const name = r.name || d?.username || ''; const av = r.avatar || d?.avatar || null;
        return { id: r.user_id, name, balance: Number(r.balance), frozen: r.frozen, has_wallet: r.has_wallet, avatar: av ? `https://cdn.discordapp.com/avatars/${r.user_id}/${av}.png?size=64` : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(r.user_id) >> 22n) % 6n)}.png` };
      });
      return NextResponse.json({ ok: true, rows: out });
    }
    case 'coins_top': {
      const { rows } = await q('SELECT user_id, balance, earned, spent, frozen FROM coin_wallets ORDER BY balance DESC LIMIT 20');
      const us = await getUsers(rows.map((r) => r.user_id)).catch(() => ({}));
      return NextResponse.json({ ok: true, rows: rows.map((r) => ({ ...r, balance: Number(r.balance), earned: Number(r.earned), spent: Number(r.spent), name: us[r.user_id]?.username || '' })) });
    }
    case 'coins_lookup': {
      const uid = str(b.user_id, 30);
      if (!/^\d{17,20}$/.test(uid)) return bad('اكتب Discord ID صحيح (17 إلى 20 رقم)');
      const [w, led, us] = await Promise.all([getWallet(uid), ledger(uid, 30), getUsers([uid]).catch(() => ({}))]);
      return NextResponse.json({ ok: true, wallet: { ...w, earned: Number(w.earned), spent: Number(w.spent) }, name: us[uid]?.username || '', ledger: led.map((l) => ({ ...l, created_at: new Date(l.created_at).toISOString() })) });
    }
    case 'coins_adjust': {
      const uid = str(b.user_id, 30);
      if (!/^\d{17,20}$/.test(uid)) return bad('اكتب Discord ID صحيح (17 إلى 20 رقم)');
      const mode = ['add', 'deduct', 'set'].includes(b.mode) ? b.mode : null;
      const amt = Math.round(Number(b.amount));
      if (!mode || !Number.isFinite(amt) || amt < 0 || amt > 1e9) return bad('الكمية غير صالحة');
      const note = str(b.note, 150) || 'تعديل من المالك';
      const w = await getWallet(uid);
      const delta = mode === 'add' ? amt : mode === 'deduct' ? -amt : amt - w.balance;
      if (delta === 0) return bad('مفيش تغيير');
      const r = await credit(uid, delta, 'admin', { note: `${mode === 'set' ? 'ضبط الرصيد' : mode === 'add' ? 'إضافة' : 'خصم'}: ${note}`, actor: s.user.id, force: true, clamp: mode === 'deduct' });
      if (!r.ok) return bad('مقدرتش أنفّذ العملية');
      await q("INSERT INTO audit_log(guild_id,user_id,user_name,service,action) VALUES(NULL,$1,$2,'coins',$3)", [s.user.id, s.user.name || null, `coins ${mode} ${amt} -> ${uid}: ${note}`]).catch(() => {});
      await logAudit('coins_adjust', `عملات ${mode === 'set' ? 'ضبط' : mode === 'add' ? 'إضافة' : 'خصم'} ${amt} للمستخدم ${uid}`);
      return NextResponse.json({ ok: true, balance: r.balance, amount: r.amount });
    }
    case 'coins_freeze': {
      const uid = str(b.user_id, 30);
      if (!/^\d{17,20}$/.test(uid)) return bad('Discord ID غير صالح');
      await q('INSERT INTO coin_wallets(user_id) VALUES($1) ON CONFLICT DO NOTHING', [uid]);
      await q('UPDATE coin_wallets SET frozen=$2 WHERE user_id=$1', [uid, !!b.frozen]);
      audit = `${b.frozen ? 'تجميد' : 'فك تجميد'} محفظة ${uid}`;
      break;
    }
    case 'coins_reverse': {
      const r = await reversePurchase(Number(b.ledger_id), s.user.id);
      if (!r.ok) return bad(r.error);
      audit = `عكس عملية عملات #${Number(b.ledger_id)}`;
      break;
    }
    case 'extend_sub': {
      const gid = str(b.guild_id, 25);
      if (!/^\d{17,20}$/.test(gid)) return bad('ID السيرفر غلط');
      const days = int(b.days, 1, 3650, 30);
      const { rows: [ex] } = await q('SELECT guild_id, suspended_at FROM subscriptions WHERE guild_id=$1', [gid]);
      if (!ex) return bad('مفيش اشتراك للسيرفر ده');
      if (ex.suspended_at) {
        // موقوف مؤقتًا: التمديد بيروح للمدة المحفوظة، والاستئناف هيطبّقها
        await q('UPDATE subscriptions SET suspended_remaining_s = COALESCE(suspended_remaining_s,0) + $2 WHERE guild_id=$1', [gid, days * 86400]);
      } else {
        await q(`UPDATE subscriptions SET expires_at = CASE WHEN expires_at > NOW()
          THEN expires_at + make_interval(days => $2) ELSE NOW() + make_interval(days => $2) END WHERE guild_id=$1`, [gid, days]);
      }
      audit = `تمديد اشتراك السيرفر ${gid} بـ ${days} يوم`;
      break;
    }
    case 'suspend_sub': {
      const gid = str(b.guild_id, 25);
      if (!/^\d{17,20}$/.test(gid)) return bad('ID السيرفر غلط');
      const { rows: [r] } = await q(
        `UPDATE subscriptions SET suspended_at=NOW(),
           suspended_remaining_s = GREATEST(0, EXTRACT(EPOCH FROM (expires_at - NOW()))::bigint),
           expires_at = NOW()
         WHERE guild_id=$1 AND suspended_at IS NULL AND expires_at > NOW() RETURNING guild_id`, [gid]);
      if (!r) return bad('الاشتراك مش شغال أو موقوف أصلًا');
      audit = `إيقاف مؤقت لاشتراك السيرفر ${gid}`;
      break;
    }
    case 'resume_sub': {
      const gid = str(b.guild_id, 25);
      if (!/^\d{17,20}$/.test(gid)) return bad('ID السيرفر غلط');
      const { rows: [r] } = await q(
        `UPDATE subscriptions SET expires_at = NOW() + make_interval(secs => COALESCE(suspended_remaining_s,0)::double precision),
           suspended_at=NULL, suspended_remaining_s=NULL
         WHERE guild_id=$1 AND suspended_at IS NOT NULL RETURNING guild_id`, [gid]);
      if (!r) return bad('الاشتراك مش موقوف');
      audit = `استئناف اشتراك السيرفر ${gid}`;
      break;
    }
    case 'set_admin_role': {
      const uid = str(b.user_id, 25);
      if (!/^\d{17,20}$/.test(uid)) return bad('ID المستخدم غلط');
      if (!ADMIN_ROLES.includes(b.role)) return bad('الدور غير صالح');
      await q(`INSERT INTO admin_roles(user_id,role,note,added_by) VALUES($1,$2,$3,$4)
        ON CONFLICT (user_id) DO UPDATE SET role=EXCLUDED.role, note=EXCLUDED.note, added_by=EXCLUDED.added_by, updated_at=NOW()`,
        [uid, b.role, str(b.note, 120), s.user.id]);
      audit = `تعيين دور أدمن «${b.role === 'moderator' ? 'مشرف' : 'مشاهد'}» للمستخدم ${uid}`;
      break;
    }
    case 'remove_admin_role':
      await q('DELETE FROM admin_roles WHERE user_id=$1', [str(b.user_id, 25)]);
      audit = `حذف دور أدمن المستخدم ${str(b.user_id, 25)}`;
      break;

    case 'search_text': {
      // بحث نصي في رسائل الشات وطلبات الدفع القديمة (قراءة بس)
      const term = str(b.q, 80);
      if (term.length < 2) return bad('اكتب كلمتين على الأقل للبحث');
      await ensureAdminExtra().catch(() => {});
      const like = `%${term.replace(/[%_\\]/g, '\\$&')}%`;
      const [msgs, pays] = await Promise.all([
        q(`SELECT id, user_id, user_name, sender, body, created_at FROM admin_chat_messages
           WHERE body ILIKE $1 ORDER BY id DESC LIMIT 30`, [like]).catch(() => ({ rows: [] })),
        q(`SELECT r.id, r.guild_id, g.name AS guild_name, r.user_name, r.reference, r.note, r.status, r.amount_text, r.created_at
           FROM payment_requests r LEFT JOIN bot_guilds g ON g.guild_id=r.guild_id
           WHERE r.reference ILIKE $1 OR r.note ILIKE $1 OR r.user_name ILIKE $1
           ORDER BY r.id DESC LIMIT 30`, [like]),
      ]);
      return NextResponse.json({ ok: true, messages: msgs.rows, payments: pays.rows });
    }
    case 'refund_quote': {
      const gid = str(b.guild_id, 25);
      await ensureAdminExtra().catch(() => {});
      const c = await refundCalc(q, gid);
      if (!c) return bad('مفيش اشتراك للسيرفر ده');
      return NextResponse.json({ ok: true, guild_name: c.guild_name, plan_name: c.plan_name,
        plan_id: c.plan_id, expires_at: new Date(c.expires_at).toISOString(),
        remaining_days: c.remainingDays, amount: c.amount });
    }
    case 'refund_sub': {
      // استرداد منظم (للمالك بس): التأكيد مربوط بحالة الاشتراك المعروضة (انتهاء+خطة+مبلغ)،
      // والحذف + تسجيل الاسترداد في معاملة واحدة — لو أي خطوة فشلت كله بيتراجع.
      const gid = str(b.guild_id, 25);
      const reason = str(b.reason, 300);
      if (!reason) return bad('اكتب سبب الاسترداد');
      await ensureAdminExtra();
      const client = await pool.connect();
      let done = null;
      try {
        await client.query('BEGIN');
        const run = (sql, params) => client.query(sql, params);
        const { rows: [lock] } = await run('SELECT guild_id FROM subscriptions WHERE guild_id=$1 FOR UPDATE', [gid]);
        if (!lock) { await client.query('ROLLBACK'); return bad('مفيش اشتراك للسيرفر ده'); }
        const c = await refundCalc(run, gid);
        const expOk = b.expected_expires_at
          && Math.abs(new Date(c.expires_at).getTime() - new Date(b.expected_expires_at).getTime()) < 2000
          && Number(b.expected_plan_id) === Number(c.plan_id)
          && Math.abs(Number(b.expected_amount) - c.amount) < 0.01;
        if (!expOk) {
          await client.query('ROLLBACK');
          return bad('الاشتراك اتغير من ساعة ما شفت العرض (تجديد/تعديل) — افتح الاسترداد تاني وشوف العرض الجديد قبل التأكيد.');
        }
        const del = await run('DELETE FROM subscriptions WHERE guild_id=$1', [gid]);
        if (!del.rowCount) { await client.query('ROLLBACK'); return bad('الاشتراك اتلغى أصلًا'); }
        await run(`INSERT INTO payment_refunds(guild_id,guild_name,plan_name,remaining_days,amount,reason,actor_id,actor_name)
                 VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
          [gid, c.guild_name || null, c.plan_name || null, c.remainingDays, c.amount, reason, s.user.id, s.user.name || null]);
        await client.query('COMMIT');
        done = c;
      } catch (e) {
        await client.query('ROLLBACK').catch(() => {});
        throw e;
      } finally { client.release(); }
      audit = `استرداد اشتراك سيرفر «${done.guild_name || gid}» (${done.remainingDays} يوم متبقي، ${done.amount} ج) — السبب: ${reason}`;
      break;
    }
    case 'winback_coupon': {
      // كوبون استرجاع خاص بضغطة: كوبون 20% لمرة واحدة + رسالة لمالك السيرفر (للمالك بس)
      const gid = str(b.guild_id, 25);
      if (!/^\d{17,20}$/.test(gid)) return bad('ID السيرفر غلط');
      const pct = int(b.percent, 5, 90, 20);
      const code = `WB-${crypto.randomBytes(3).toString('hex')}`.toUpperCase();
      await ensureAdminExtra().catch(() => {});
      await q(`INSERT INTO coupons(code,percent,plan_id,max_uses,expires_at,note,guild_id)
               VALUES($1,$2,NULL,1,NOW()+make_interval(days => 14),$3,$4)`,
        [code, pct, `استرجاع سيرفر ${gid}`, gid]);
      const body = str(b.body, 1500) ||
        `وحشتنا! 💜 عملنالك كوبون خصم خاص ${pct}% على أي خطة: **${code}** (صالح 14 يوم، لمرة واحدة). جدّد اشتراكك من الداشبورد واستخدم الكوبون عند الدفع.`;
      let dmQueued = true;
      await enqueueBotCommand(gid, 'dm_owner', { body }, s.user.id, s.user.name || null).catch(() => { dmQueued = false; });
      audit = `كوبون استرجاع ${code} (${pct}%) لسيرفر ${gid}${dmQueued ? ' — رسالة الخاص في الطابور' : ' — ⚠️ رسالة الخاص ما اتحطتش في الطابور'}`;
      await logAudit('winback_coupon', audit);
      return NextResponse.json({ ok: true, code, dm_queued: dmQueued });
    }
    case 'segment_action': {
      // إجراءات جماعية بشرائح — للمالك بس (بوابة canDoOp): مراسلة باسم البوت أو تمديد جماعي
      const segment = str(b.segment, 30);
      const guildIds = await segmentGuilds(segment);
      if (!guildIds) return bad('شريحة غير صالحة');
      if (!guildIds.length) return bad('الشريحة دي فاضية دلوقتي');
      if (b.action === 'extend') {
        if (segment === 'free_active') return bad('الشريحة المجانية للمراسلة بس — مفيش اشتراك يتمدد');
        const days = int(b.days, 1, 365, 7);
        const upd = await q(`UPDATE subscriptions SET expires_at = CASE WHEN expires_at > NOW()
                   THEN expires_at + make_interval(days => $2) ELSE NOW() + make_interval(days => $2) END
                 WHERE guild_id = ANY($1) AND suspended_at IS NULL`, [guildIds, days]);
        audit = `تمديد جماعي ${days} يوم لشريحة «${SEGMENTS[segment]}» (${upd.rowCount} اشتراك اتمدد فعليًا من ${guildIds.length} سيرفر)`;
        await notifyConfig(null, 'platform');
        await logAudit('segment_action', audit);
        return NextResponse.json({ ok: true, affected: upd.rowCount, total: guildIds.length });
      }
      const body = str(b.body, 2000);
      if (!body) return bad('اكتب نص الرسالة');
      const queued = []; const failed = [];
      for (const gid of guildIds) {
        try { await enqueueBotCommand(gid, 'dm_owner', { body }, s.user.id, s.user.name || null); queued.push(gid); }
        catch { failed.push(gid); }
      }
      audit = `مراسلة جماعية لشريحة «${SEGMENTS[segment]}» (${queued.length} في الطابور${failed.length ? `، ⚠️ ${failed.length} فشل: ${failed.join(', ')}` : ''})`;
      await logAudit('segment_action', audit);
      if (failed.length) return NextResponse.json(
        { error: `اتحط ${queued.length} في الطابور وفشل ${failed.length} (${failed.join(', ')}) — أعد المحاولة للفاشلين بس`, queued: queued.length, failed },
        { status: 502 });
      return NextResponse.json({ ok: true, queued: queued.length, failed });
    }
    case 'add_note': {
      const type = b.target_type === 'guild' ? 'guild' : 'user';
      const tid = str(b.target_id, 25);
      const body = str(b.body, 1000);
      if (!/^\d{17,20}$/.test(tid)) return bad('ID غير صالح');
      if (!body) return bad('اكتب الملاحظة');
      await ensureAdminExtra();
      await q('INSERT INTO admin_notes(target_type,target_id,body,author_id,author_name) VALUES($1,$2,$3,$4,$5)',
        [type, tid, body, s.user.id, s.user.name || null]);
      audit = `ملاحظة CRM على ${type === 'guild' ? 'سيرفر' : 'مستخدم'} ${tid}`;
      break;
    }
    case 'delete_note':
      await ensureAdminExtra();
      await q('DELETE FROM admin_notes WHERE id=$1', [Number(b.id)]);
      audit = `حذف ملاحظة CRM #${Number(b.id)}`;
      break;
    case 'add_task': {
      const title = str(b.title, 300);
      if (!title) return bad('اكتب عنوان المهمة');
      const due = b.due_at ? new Date(b.due_at) : null;
      await ensureAdminExtra();
      await q('INSERT INTO admin_tasks(title,due_at,created_by) VALUES($1,$2,$3)',
        [title, due && Number.isFinite(due.getTime()) ? due.toISOString() : null, s.user.id]);
      audit = `مهمة داخلية جديدة: ${title}`;
      break;
    }
    case 'toggle_task':
      await ensureAdminExtra();
      await q('UPDATE admin_tasks SET done = NOT done, done_at = CASE WHEN done THEN NULL ELSE NOW() END WHERE id=$1', [Number(b.id)]);
      audit = `تبديل حالة مهمة داخلية #${Number(b.id)}`;
      break;
    case 'delete_task':
      await ensureAdminExtra();
      await q('DELETE FROM admin_tasks WHERE id=$1', [Number(b.id)]);
      audit = `حذف مهمة داخلية #${Number(b.id)}`;
      break;
    default: return bad('عملية غير معروفة');
  }
  // إعدادات منصة/خطط/اشتراكات: إشعار لحظي للبوت يعيد قراءة البوابات فورًا
  if (audit && ['save_plan', 'delete_plan', 'save_services', 'save_settings', 'grant', 'revoke',
    'extend_sub', 'suspend_sub', 'resume_sub', 'refund_sub', 'grant_user', 'revoke_user'].includes(b.op)) {
    await notifyConfig(b.guild_id || null, 'platform');
  }
  if (audit) await logAudit(b.op, audit);
  return NextResponse.json({ ok: true });
}
