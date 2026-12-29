import pg from 'pg';
import crypto from 'crypto';

const g = globalThis;
export const pool = (g.__megzPool ||= new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  // التحقق من شهادة SSL مفعّل افتراضيًا. لو الاتصال فشل عندك، اضبط DATABASE_SSL_INSECURE=1 (مش مفضّل).
  ssl: process.env.DATABASE_SSL === 'disable' ? false : { rejectUnauthorized: process.env.DATABASE_SSL_INSECURE !== '1' },
  // Supabase المجاني حد اتصالاته صغير والبوتات واخدة جزء ثابت منه؛ كل نسخة
  // serverless بـ5 اتصالات كانت بتستنفد الباقي (53300) وقت الذروة فتقع صفحات
  // الداشبورد كلها. اتصالان لكل نسخة يكفوا، والخامل يقفل بسرعة.
  max: 2,
  keepAlive: true, keepAliveInitialDelayMillis: 10000,
  idleTimeoutMillis: 5000, connectionTimeoutMillis: 8000, maxUses: 2000,
}));
if (!g.__megzPoolErr) { g.__megzPoolErr = true; pool.on('error', () => {}); }

const QT = Number(process.env.DB_QUERY_TIMEOUT_MS || 8000);
const isRead = (t) => /^\s*(select|with)\b/i.test(String(t?.text ?? t));
const withTimeout = (p) => {
  let id;
  return Promise.race([p, new Promise((_, rej) => { id = setTimeout(() => rej(Object.assign(new Error('db timeout'), { transient: true })), QT); })])
    .finally(() => clearTimeout(id));
};
// أخطاء لحظية: استنفاد اتصالات Supabase (53300) أو اتصال ميت/مهلة.
// القراءات بتتعاد لحد مرتين بانتظار متزايد. الكتابات بتتعاد بس لو الفشل
// حصل قبل تنفيذ الاستعلام أصلًا (رفض اتصال جديد)، فمفيش خطر تكرار.
const CONNECT_FAIL = new Set(['53300', '08006', '08001', '08004', '57P03']);
const isTransient = (e) => e.transient || CONNECT_FAIL.has(e.code)
  || /terminated|ECONNRESET|ETIMEDOUT|EPIPE|Connection|remaining connection slots/i.test(e.message || '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function q(text, params) {
  const read = isRead(text);
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try { return await withTimeout(pool.query(text, params)); }
    catch (e) {
      lastErr = e;
      const retryable = isTransient(e) && (read || CONNECT_FAIL.has(e.code));
      if (!retryable || attempt === 2) throw e;
      await sleep(400 * (attempt + 1) + Math.floor(Math.random() * 300));
    }
  }
  throw lastErr;
}

// نفس جداول البوت (CREATE IF NOT EXISTS) + جدول الجلسات
async function runDdl() {
    await q(`CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY, user_data JSONB, guilds JSONB, expires_at TIMESTAMPTZ)`);
    await q(`CREATE TABLE IF NOT EXISTS guild_settings (
      guild_id TEXT PRIMARY KEY, welcome_channel TEXT, welcome_message TEXT,
      leave_channel TEXT, autorole TEXT, log_channel TEXT, ticket_category TEXT, ticket_role TEXT,
      automod_links BOOLEAN DEFAULT FALSE, automod_spam BOOLEAN DEFAULT FALSE, automod_words TEXT DEFAULT '')`);
    await q(`CREATE TABLE IF NOT EXISTS warnings (
      id SERIAL PRIMARY KEY, guild_id TEXT, user_id TEXT, mod_id TEXT, reason TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS users (
      guild_id TEXT, user_id TEXT, xp INTEGER DEFAULT 0, level INTEGER DEFAULT 0,
      balance BIGINT DEFAULT 0, last_daily TIMESTAMPTZ, last_work TIMESTAMPTZ,
      PRIMARY KEY (guild_id, user_id))`);
    await q(`CREATE TABLE IF NOT EXISTS giveaways (
      id SERIAL PRIMARY KEY, guild_id TEXT, channel_id TEXT, message_id TEXT, prize TEXT,
      winners INTEGER DEFAULT 1, ends_at TIMESTAMPTZ, ended BOOLEAN DEFAULT FALSE)`);
    await q(`CREATE TABLE IF NOT EXISTS giveaway_entries (giveaway_id INTEGER, user_id TEXT, PRIMARY KEY (giveaway_id, user_id))`);
    await q(`ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS entry_mode TEXT DEFAULT 'button'`);
    await q(`ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS winners_list TEXT DEFAULT ''`);
    await q(`ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS cancelled BOOLEAN DEFAULT FALSE`);
    await q(`CREATE TABLE IF NOT EXISTS shop_items (
      id SERIAL PRIMARY KEY, guild_id TEXT, name TEXT, description TEXT DEFAULT '', price INTEGER DEFAULT 100,
      kind TEXT DEFAULT 'role', role_id TEXT, duration_days INTEGER DEFAULT 0, stock INTEGER DEFAULT -1,
      max_per_user INTEGER DEFAULT 0, active BOOLEAN DEFAULT TRUE, sort INTEGER DEFAULT 0, created_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS shop_purchases (
      id SERIAL PRIMARY KEY, guild_id TEXT, user_id TEXT, item_id INTEGER, item_name TEXT, price INTEGER,
      status TEXT DEFAULT 'done', source TEXT DEFAULT 'discord', expires_at TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS shop_wallet (guild_id TEXT, user_id TEXT, spent BIGINT DEFAULT 0, PRIMARY KEY (guild_id, user_id))`);
    await q(`CREATE TABLE IF NOT EXISTS shop_settings (guild_id TEXT PRIMARY KEY, log_channel TEXT DEFAULT '')`);
    await q(`ALTER TABLE guild_settings ADD COLUMN IF NOT EXISTS channels_default_off BOOLEAN DEFAULT FALSE`);
    // حقل «فلتر عربي ذكي» في الرقابة التلقائية بيتحفظ في guild_settings (store: 'settings')
    // والعمود مكانش موجود، فكل حفظ أوتومود كان بيقع بخطأ عام والقيم القديمة تفضل.
    await q(`ALTER TABLE guild_settings ADD COLUMN IF NOT EXISTS automod_words_smart BOOLEAN DEFAULT TRUE`);
    await q(`CREATE TABLE IF NOT EXISTS channel_rules (
      guild_id TEXT, channel_id TEXT, services TEXT[] DEFAULT '{}', PRIMARY KEY (guild_id, channel_id))`);
    await q(`CREATE TABLE IF NOT EXISTS service_config (
      guild_id TEXT, service TEXT, config JSONB DEFAULT '{}', PRIMARY KEY (guild_id, service))`);
    await q(`CREATE TABLE IF NOT EXISTS backups (
      id SERIAL PRIMARY KEY, guild_id TEXT, created_at TIMESTAMPTZ DEFAULT NOW(), kind TEXT, data JSONB)`);
    await q(`CREATE TABLE IF NOT EXISTS plans (
      id SERIAL PRIMARY KEY, name TEXT, description TEXT DEFAULT '', price TEXT DEFAULT '',
      duration_days INTEGER DEFAULT 30, features TEXT[] DEFAULT '{}', sort INTEGER DEFAULT 0, active BOOLEAN DEFAULT TRUE)`);
    await q(`ALTER TABLE plans ADD COLUMN IF NOT EXISTS period TEXT DEFAULT 'month'`);
    await q(`ALTER TABLE plans ADD COLUMN IF NOT EXISTS price_num NUMERIC`);
    await q(`ALTER TABLE plans ADD COLUMN IF NOT EXISTS highlighted BOOLEAN DEFAULT FALSE`);
    await q(`CREATE TABLE IF NOT EXISTS subscriptions (
      guild_id TEXT PRIMARY KEY, plan_id INTEGER, expires_at TIMESTAMPTZ, granted_by TEXT, created_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS platform_settings (key TEXT PRIMARY KEY, value JSONB)`);
    await q(`CREATE TABLE IF NOT EXISTS service_state (
      guild_id TEXT, service TEXT, enabled BOOLEAN DEFAULT TRUE, disabled_commands TEXT[] DEFAULT '{}', PRIMARY KEY (guild_id, service))`);
    await q(`CREATE TABLE IF NOT EXISTS codes (
      code TEXT PRIMARY KEY, plan_id INTEGER, days INTEGER, used_by_guild TEXT, used_at TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS audit_log (
      id SERIAL PRIMARY KEY, guild_id TEXT, user_id TEXT, user_name TEXT, service TEXT, action TEXT, created_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`INSERT INTO plans(name,description,price,price_num,duration_days,features,sort,highlighted)
             SELECT * FROM (VALUES
               ('Go','الخدمات المدفوعة الأساسية','100 جنيه / شهر',100,30,ARRAY['*'],1,FALSE),
               ('Prime','كل الخدمات المدفوعة + أولوية الدعم','200 جنيه / شهر',200,30,ARRAY['*'],2,FALSE),
               ('MêGz','كل المميزات + دعم بأولوية قصوى','300 جنيه / شهر',300,30,ARRAY['*'],3,TRUE)
             ) AS v(name,description,price,price_num,duration_days,features,sort,highlighted)
             WHERE NOT EXISTS (SELECT 1 FROM plans)`);
    // توحيد أسماء الخطط المطلوبة: Go (100) / Prime (200) / MêGz (300) — إعادة تسمية فقط، الاشتراكات الحالية محفوظة
    await q(`UPDATE plans SET name='Go', description='الخدمات المدفوعة الأساسية', price='100 جنيه / شهر', price_num=100, period='month', duration_days=30, sort=1, highlighted=FALSE WHERE lower(name)='premium'`);
    await q(`UPDATE plans SET name='Prime', description='كل الخدمات المدفوعة + أولوية الدعم', price='200 جنيه / شهر', price_num=200, period='month', duration_days=30, sort=2, highlighted=FALSE WHERE lower(name)='vip'`);
    await q(`INSERT INTO plans(name,description,price,price_num,duration_days,features,sort,highlighted)
             SELECT 'MêGz','كل المميزات + دعم بأولوية قصوى','300 جنيه / شهر',300,30,ARRAY['*'],3,TRUE
             WHERE NOT EXISTS (SELECT 1 FROM plans WHERE name='MêGz')`);
    await q(`ALTER TABLE users ADD COLUMN IF NOT EXISTS vxp INTEGER DEFAULT 0`);
    await q(`ALTER TABLE users ADD COLUMN IF NOT EXISTS vlevel INTEGER DEFAULT 0`);
    await q(`CREATE TABLE IF NOT EXISTS reports (
      id SERIAL PRIMARY KEY, guild_id TEXT, reporter_id TEXT, target_id TEXT, answers JSONB,
      status TEXT DEFAULT 'pending', message_id TEXT, created_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS daily_stats (
      guild_id TEXT, day DATE, messages INTEGER DEFAULT 0, joins INTEGER DEFAULT 0, leaves INTEGER DEFAULT 0,
      voice_minutes INTEGER DEFAULT 0, PRIMARY KEY (guild_id, day))`);
    await q(`CREATE TABLE IF NOT EXISTS channel_stats (
      guild_id TEXT, channel_id TEXT, day DATE, messages INTEGER DEFAULT 0, PRIMARY KEY (guild_id, channel_id, day))`);
    await q(`CREATE TABLE IF NOT EXISTS event_log (
      id SERIAL PRIMARY KEY, guild_id TEXT, kind TEXT, actor_id TEXT, target_id TEXT, summary TEXT, created_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS images (
      id TEXT PRIMARY KEY, guild_id TEXT, mime TEXT, size INTEGER, data BYTEA, created_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE INDEX IF NOT EXISTS images_guild_idx ON images (guild_id)`);
    await q(`CREATE TABLE IF NOT EXISTS payment_requests (
      id SERIAL PRIMARY KEY, guild_id TEXT, user_id TEXT, user_name TEXT, plan_id INTEGER, days INTEGER,
      amount_text TEXT DEFAULT '', reference TEXT DEFAULT '', status TEXT DEFAULT 'pending', note TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW(), decided_at TIMESTAMPTZ, decided_by TEXT)`);
    await q(`ALTER TABLE payment_requests ADD COLUMN IF NOT EXISTS notified BOOLEAN DEFAULT FALSE`);
    await q(`ALTER TABLE payment_requests ADD COLUMN IF NOT EXISTS receipt BYTEA`);
    await q(`ALTER TABLE payment_requests ADD COLUMN IF NOT EXISTS receipt_mime TEXT`);
    await q(`CREATE TABLE IF NOT EXISTS bot_commands (
      id SERIAL PRIMARY KEY, guild_id TEXT, kind TEXT, payload JSONB DEFAULT '{}', status TEXT DEFAULT 'pending',
      result TEXT DEFAULT '', created_by TEXT, created_by_name TEXT, created_at TIMESTAMPTZ DEFAULT NOW(), done_at TIMESTAMPTZ)`);
    await q(`CREATE TABLE IF NOT EXISTS staffdm_threads (id SERIAL PRIMARY KEY, guild_id TEXT NOT NULL, user_id TEXT NOT NULL, user_name TEXT, staff_id TEXT, staff_name TEXT,
      subject TEXT, display_name TEXT, hours INTEGER DEFAULT 48, status TEXT DEFAULT 'waiting', dm_channel_id TEXT, dm_message_id TEXT,
      created_at TIMESTAMPTZ DEFAULT now(), expires_at TIMESTAMPTZ, last_reply_at TIMESTAMPTZ, source TEXT DEFAULT 'command')`);
    await q(`CREATE TABLE IF NOT EXISTS staffdm_msgs (id SERIAL PRIMARY KEY, thread_id INTEGER, dir TEXT, author_id TEXT, author_name TEXT, content TEXT, at TIMESTAMPTZ DEFAULT now())`);
    await q(`CREATE TABLE IF NOT EXISTS tempbans (guild_id TEXT NOT NULL, user_id TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL, PRIMARY KEY (guild_id, user_id))`);
    await q(`CREATE TABLE IF NOT EXISTS command_usage (guild_id TEXT NOT NULL, command TEXT NOT NULL, day DATE NOT NULL DEFAULT CURRENT_DATE, uses INTEGER DEFAULT 0, PRIMARY KEY (guild_id, command, day))`);
    await q(`CREATE TABLE IF NOT EXISTS ticket_ratings (ticket_id INTEGER PRIMARY KEY, guild_id TEXT NOT NULL, user_id TEXT NOT NULL, claimed_by TEXT, number INTEGER, stars INTEGER, comment TEXT, asked_at TIMESTAMPTZ DEFAULT now(), rated_at TIMESTAMPTZ)`);
    await q(`ALTER TABLE ticket_ratings ADD COLUMN IF NOT EXISTS voided BOOLEAN DEFAULT false`);
    await q(`CREATE TABLE IF NOT EXISTS entrance_tracks (id SERIAL PRIMARY KEY, guild_id TEXT NOT NULL, name TEXT NOT NULL, mime TEXT, size INTEGER, seconds NUMERIC, data BYTEA NOT NULL, created_by TEXT, created_at TIMESTAMPTZ DEFAULT now())`);
    await q(`ALTER TABLE entrance_tracks ADD COLUMN IF NOT EXISTS done BOOLEAN DEFAULT true`);
    await q(`CREATE TABLE IF NOT EXISTS entrance_users (guild_id TEXT NOT NULL, user_id TEXT NOT NULL, user_name TEXT, track_id INTEGER NOT NULL, PRIMARY KEY (guild_id, user_id))`);
    await q(`CREATE TABLE IF NOT EXISTS owner_entrance (id INTEGER PRIMARY KEY, enabled BOOLEAN DEFAULT false, name TEXT, mime TEXT, size INTEGER DEFAULT 0, seconds NUMERIC, data BYTEA, done BOOLEAN DEFAULT true, created_by TEXT, updated_at TIMESTAMPTZ DEFAULT now())`);
    await q(`CREATE TABLE IF NOT EXISTS status_incidents (id SERIAL PRIMARY KEY, started_at TIMESTAMPTZ, ended_at TIMESTAMPTZ)`);
    await q(`CREATE TABLE IF NOT EXISTS guild_leave_requests (
      id SERIAL PRIMARY KEY, guild_id TEXT, guild_name TEXT, requested_by TEXT, status TEXT DEFAULT 'pending',
      result TEXT DEFAULT '', created_at TIMESTAMPTZ DEFAULT NOW(), done_at TIMESTAMPTZ)`);
    await q(`CREATE TABLE IF NOT EXISTS music_state (guild_id TEXT PRIMARY KEY, state JSONB, updated_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS scheduled_messages (
      id SERIAL PRIMARY KEY, guild_id TEXT, channel_id TEXT, content TEXT DEFAULT '', embed JSONB, run_at TIMESTAMPTZ,
      repeat TEXT DEFAULT 'none', status TEXT DEFAULT 'active', result TEXT DEFAULT '', last_run TIMESTAMPTZ,
      created_by TEXT, created_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS dashboard_staff (
      guild_id TEXT, user_id TEXT, sections TEXT[] DEFAULT '{}', note TEXT DEFAULT '', added_by TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(), PRIMARY KEY (guild_id, user_id))`);
    await q(`CREATE TABLE IF NOT EXISTS reaction_roles (
      id SERIAL PRIMARY KEY, guild_id TEXT, channel_id TEXT, message_id TEXT, emoji TEXT, emoji_raw TEXT, role_id TEXT,
      mode TEXT DEFAULT 'toggle', created_by TEXT, created_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS member_sub_roles (
      id SERIAL PRIMARY KEY, user_id TEXT, sub_guild_id TEXT, role_guild_id TEXT, role_id TEXT,
      status TEXT DEFAULT 'pending', attempts INTEGER DEFAULT 0, note TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE (user_id, sub_guild_id))`);
    await q(`ALTER TABLE plans ADD COLUMN IF NOT EXISTS role_id TEXT DEFAULT ''`);
    await q(`ALTER TABLE member_sub_roles ADD COLUMN IF NOT EXISTS prev_role_id TEXT DEFAULT ''`);
    await q(`ALTER TABLE bot_guilds ADD COLUMN IF NOT EXISTS first_seen TIMESTAMPTZ DEFAULT NOW()`);
    await q(`CREATE TABLE IF NOT EXISTS coin_wallets (user_id TEXT PRIMARY KEY, balance BIGINT NOT NULL DEFAULT 0 CHECK (balance >= 0), earned BIGINT NOT NULL DEFAULT 0, spent BIGINT NOT NULL DEFAULT 0,
      frozen BOOLEAN NOT NULL DEFAULT FALSE, streak INTEGER NOT NULL DEFAULT 0, last_checkin DATE, updated_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS coin_ledger (id BIGSERIAL PRIMARY KEY, user_id TEXT NOT NULL, delta BIGINT NOT NULL, balance_after BIGINT NOT NULL, kind TEXT NOT NULL, ref TEXT,
      note TEXT DEFAULT '', guild_id TEXT, actor TEXT, reversed BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE UNIQUE INDEX IF NOT EXISTS coin_ledger_ref_uq ON coin_ledger (user_id, ref) WHERE ref IS NOT NULL`);
    await q(`CREATE INDEX IF NOT EXISTS coin_ledger_user_idx ON coin_ledger (user_id, id DESC)`);
    await q(`CREATE TABLE IF NOT EXISTS dashboard_users (user_id TEXT PRIMARY KEY, name TEXT, avatar TEXT, first_seen TIMESTAMPTZ DEFAULT NOW(), last_seen TIMESTAMPTZ DEFAULT NOW())`);
    await q(`INSERT INTO dashboard_users(user_id,name,avatar) SELECT DISTINCT ON (user_data->>'id') user_data->>'id', user_data->>'name', user_data->>'avatar' FROM sessions WHERE user_data->>'id' ~ '^[0-9]{17,20}$' ON CONFLICT DO NOTHING`).catch(() => {});
    await q(`CREATE TABLE IF NOT EXISTS coin_daily (user_id TEXT, day DATE, kind TEXT, amount INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, day, kind))`);
    await q(`CREATE TABLE IF NOT EXISTS template_unlocks (guild_id TEXT, template INTEGER, user_id TEXT, price INTEGER, ledger_id BIGINT, created_at TIMESTAMPTZ DEFAULT NOW(), PRIMARY KEY (guild_id, template))`);
    await q(`CREATE INDEX IF NOT EXISTS bot_commands_status_idx ON bot_commands (status, id)`);
    await q(`ALTER TABLE payment_requests ADD COLUMN IF NOT EXISTS amount_num NUMERIC`);
    await q(`UPDATE payment_requests SET amount_num=NULLIF(regexp_replace(split_part(amount_text,' ',1),'[^0-9.]','','g'),'')::numeric WHERE status='approved' AND amount_num IS NULL AND amount_text ~ '[0-9]'`);
    await q(`ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS reminded_for TIMESTAMPTZ`);
    await q(`ALTER TABLE sessions ADD COLUMN IF NOT EXISTS access_token TEXT`);
    await q(`ALTER TABLE sessions ADD COLUMN IF NOT EXISTS refresh_token TEXT`);
    await q(`ALTER TABLE sessions ADD COLUMN IF NOT EXISTS token_expires_at TIMESTAMPTZ`);
    await q(`ALTER TABLE sessions ADD COLUMN IF NOT EXISTS guilds_refreshed_at TIMESTAMPTZ`);
    await q(`CREATE TABLE IF NOT EXISTS coupons (
      code TEXT PRIMARY KEY, percent INTEGER NOT NULL, plan_id INTEGER, max_uses INTEGER, used_count INTEGER DEFAULT 0,
      expires_at TIMESTAMPTZ, active BOOLEAN DEFAULT TRUE, note TEXT DEFAULT '', created_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`ALTER TABLE payment_requests ADD COLUMN IF NOT EXISTS coupon_code TEXT`);
    await q(`ALTER TABLE payment_requests ADD COLUMN IF NOT EXISTS discount_pct INTEGER`);
    await q(`ALTER TABLE codes ADD COLUMN IF NOT EXISTS kind TEXT DEFAULT 'paid'`);
    await q(`ALTER TABLE codes ADD COLUMN IF NOT EXISTS note TEXT DEFAULT ''`);
    await q(`ALTER TABLE codes ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ`);
    await q(`CREATE TABLE IF NOT EXISTS badges (guild_id TEXT, user_id TEXT, badge TEXT, awarded_at TIMESTAMPTZ DEFAULT NOW(), PRIMARY KEY (guild_id, user_id, badge))`);
    await q(`CREATE TABLE IF NOT EXISTS weekly_reports (guild_id TEXT PRIMARY KEY, last_sent TIMESTAMPTZ)`);
    await q(`INSERT INTO platform_settings(key,value) VALUES('instapay_number','"01023588751"') ON CONFLICT (key) DO NOTHING`);
    await q(`INSERT INTO platform_settings(key,value) VALUES('instapay_name','"Basem samir Ebeid"') ON CONFLICT (key) DO NOTHING`);
    await q(`UPDATE plans SET price='200 جنيه / شهر' WHERE COALESCE(price,'')='' AND duration_days=30 AND (SELECT COUNT(*) FROM plans)=1`);
    await q(`CREATE TABLE IF NOT EXISTS user_grants (
      user_id TEXT PRIMARY KEY, mode TEXT DEFAULT 'allow', services TEXT[] DEFAULT '{*}', expires_at TIMESTAMPTZ,
      note TEXT DEFAULT '', granted_by TEXT, created_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS bot_status (
      id INTEGER PRIMARY KEY, last_heartbeat TIMESTAMPTZ, guild_count INTEGER,
      ping INTEGER, started_at TIMESTAMPTZ, tag TEXT)`);
    for (const c of ['cmd_expected INTEGER', 'cmd_global INTEGER', 'cmd_guild INTEGER', 'cmd_scope TEXT', 'cmd_error TEXT', 'cmd_checked_at TIMESTAMPTZ', 'last_error TEXT', 'last_error_at TIMESTAMPTZ']) {
      await q(`ALTER TABLE bot_status ADD COLUMN IF NOT EXISTS ${c}`);
    }
    await q(`CREATE TABLE IF NOT EXISTS bot_guilds (
      guild_id TEXT PRIMARY KEY, name TEXT, icon TEXT, member_count INTEGER,
      updated_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS admin_audit (
      id SERIAL PRIMARY KEY, op TEXT, actor_id TEXT, actor_name TEXT, summary TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS platform_announcements (
      id SERIAL PRIMARY KEY, title TEXT, body TEXT DEFAULT '', status TEXT DEFAULT 'pending',
      sent_count INTEGER DEFAULT 0, created_by TEXT, created_at TIMESTAMPTZ DEFAULT NOW(), sent_at TIMESTAMPTZ)`);
    await q(`ALTER TABLE platform_announcements ADD COLUMN IF NOT EXISTS send_at TIMESTAMPTZ`);
    await q(`ALTER TABLE backups ADD COLUMN IF NOT EXISTS code TEXT`);
    await q(`CREATE UNIQUE INDEX IF NOT EXISTS backups_code_uq ON backups(code) WHERE code IS NOT NULL`);
    await q(`CREATE TABLE IF NOT EXISTS economy_snapshots (guild_id TEXT, day DATE, total_balance BIGINT DEFAULT 0, holders INTEGER DEFAULT 0, top_balance BIGINT DEFAULT 0, PRIMARY KEY (guild_id, day))`);
    await q(`CREATE TABLE IF NOT EXISTS coin_snapshots (day DATE PRIMARY KEY, total BIGINT DEFAULT 0, wallets INTEGER DEFAULT 0)`);
    await q(`CREATE TABLE IF NOT EXISTS guild_snapshots (day DATE PRIMARY KEY, guilds INTEGER DEFAULT 0, members BIGINT DEFAULT 0)`);
    await q(`CREATE TABLE IF NOT EXISTS guild_churn (id SERIAL PRIMARY KEY, guild_id TEXT, name TEXT, member_count INTEGER, left_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS member_daily_stats (guild_id TEXT, user_id TEXT, day DATE, messages INTEGER DEFAULT 0, PRIMARY KEY (guild_id, user_id, day))`);
    // ===== C5: Public API + Webhooks + Referrals + Scheduled backups =====
    await q(`CREATE TABLE IF NOT EXISTS api_keys (
      id BIGSERIAL PRIMARY KEY, guild_id TEXT, name TEXT, key_hash TEXT UNIQUE, scopes TEXT DEFAULT 'read',
      created_by TEXT, created_at TIMESTAMPTZ DEFAULT now(), last_used_at TIMESTAMPTZ)`);
    await q(`CREATE INDEX IF NOT EXISTS api_keys_guild_idx ON api_keys (guild_id, id DESC)`);
    await q(`CREATE TABLE IF NOT EXISTS webhooks (
      id BIGSERIAL PRIMARY KEY, guild_id TEXT, url TEXT, events TEXT, secret TEXT,
      active BOOLEAN DEFAULT true, created_at TIMESTAMPTZ DEFAULT now())`);
    await q(`CREATE INDEX IF NOT EXISTS webhooks_guild_idx ON webhooks (guild_id, active)`);
    await q(`CREATE TABLE IF NOT EXISTS webhook_outbox (
      id BIGSERIAL PRIMARY KEY, guild_id TEXT, event TEXT, payload JSONB,
      created_at TIMESTAMPTZ DEFAULT now())`);
    await q(`CREATE INDEX IF NOT EXISTS webhook_outbox_id_idx ON webhook_outbox (id)`);
    await q(`CREATE TABLE IF NOT EXISTS referrals (
      id BIGSERIAL PRIMARY KEY, code TEXT, referrer_user_id TEXT, guild_id TEXT,
      rewarded BOOLEAN DEFAULT false, created_at TIMESTAMPTZ DEFAULT now(), UNIQUE(guild_id))`);
    await q(`CREATE TABLE IF NOT EXISTS backup_exports (
      id BIGSERIAL PRIMARY KEY, created_at TIMESTAMPTZ DEFAULT now(), size_bytes BIGINT DEFAULT 0, data JSONB)`);
    // ===== لوحة الأدمن: سجل أخطاء موحّد (بوت + داشبورد) + أدوار أدمن + إيقاف مؤقت للاشتراكات =====
    await q(`CREATE TABLE IF NOT EXISTS error_log (
      id BIGSERIAL PRIMARY KEY, source TEXT NOT NULL, where_at TEXT, message TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE INDEX IF NOT EXISTS error_log_created_idx ON error_log (created_at DESC)`);
    await q(`CREATE TABLE IF NOT EXISTS admin_roles (
      user_id TEXT PRIMARY KEY, role TEXT NOT NULL, note TEXT DEFAULT '',
      added_by TEXT, created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW())`);
    // الإيقاف المؤقت: بنحفظ المدة المتبقية ونقرّب expires_at لدلوقتي، فالبوت والداشبورد
    // بيوقفوا المميزات فورًا من غير أي تعديل في منطق فحص الاشتراك، والاستئناف بيرجّع المدة.
    await q(`ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ`);
    await q(`ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS suspended_remaining_s BIGINT`);
}

// بيشغّل الـDDL مرة واحدة بس لكل نسخة من الكود (بدل ~56 استعلام في كل cold start)
export function ensure() {
  return (g.__megzReady ||= (async () => {
    const ver = crypto.createHash('sha1').update(runDdl.toString()).digest('hex').slice(0, 16);
    await q('CREATE TABLE IF NOT EXISTS megz_schema (id INTEGER PRIMARY KEY, ver TEXT)');
    const { rows } = await q('SELECT ver FROM megz_schema WHERE id=1');
    if (rows[0]?.ver === ver) return;
    await runDdl();
    await q('INSERT INTO megz_schema(id, ver) VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET ver=$1', [ver]);
  })().catch((e) => { g.__megzReady = null; throw e; }));
}
