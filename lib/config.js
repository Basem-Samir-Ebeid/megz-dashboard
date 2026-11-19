import crypto from 'crypto';
import { q, ensure } from './db';
import { SVC } from './schema';

const SNOW = /^\d{17,20}$/;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const defaultOf = (f) => f.def ?? (f.type === 'bool' ? false : f.type === 'number' ? (f.min ?? 0) : f.type === 'list' || f.type === 'roles' ? [] : f.type.match(/channel|voice|category|role/) ? null : '');

export function clean(f, v) {
  switch (f.type) {
    case 'channel': case 'voice': case 'category': case 'role':
      return typeof v === 'string' && SNOW.test(v) ? v : null;
    case 'bool': return !!v;
    case 'number': {
      const n = Number(v);
      return Number.isFinite(n) ? clamp(Math.round(n), f.min ?? 0, f.max ?? 1e9) : defaultOf(f);
    }
    case 'select': return f.options.some(([k]) => k === v) ? v : defaultOf(f);
    case 'text': case 'textarea': return typeof v === 'string' ? v.trim().slice(0, f.max || (f.type === 'text' ? 200 : 1000)) : '';
    case 'roles': return Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && SNOW.test(x)))].slice(0, 25) : [];
    case 'hidden': return typeof v === 'string' && /^[a-f0-9]{8}$/.test(v) ? v : crypto.randomBytes(4).toString('hex');
    case 'list': {
      if (!Array.isArray(v)) return [];
      return v.slice(0, f.max || 20).map((it) => Object.fromEntries(f.item.map((sub) => [sub.key, clean(sub, it?.[sub.key])])))
        .filter((it) => f.item.some((sub) => sub.type !== 'hidden' && sub.type !== 'select' && sub.type !== 'number' && sub.type !== 'bool' && it[sub.key] && (!Array.isArray(it[sub.key]) || it[sub.key].length)));
    }
    default: return null;
  }
}

export async function readValues(gid, service) {
  await ensure();
  const svc = SVC[service];
  const [{ rows: [st] }, { rows: [cf] }] = await Promise.all([
    q('SELECT * FROM guild_settings WHERE guild_id=$1', [gid]),
    q('SELECT config FROM service_config WHERE guild_id=$1 AND service=$2', [gid, service]),
  ]);
  const conf = cf?.config || {};
  return Object.fromEntries(svc.fields.map((f) => {
    const raw = f.store === 'settings' ? st?.[f.key] : conf[f.key];
    return [f.key, raw === undefined || raw === null ? defaultOf(f) : raw];
  }));
}

export async function saveValues(gid, service, values) {
  await ensure();
  const svc = SVC[service];
  const settings = {}, conf = {};
  for (const f of svc.fields) {
    const v = clean(f, values[f.key]);
    if (f.store === 'settings') settings[f.key] = (f.type === 'text' || f.type === 'textarea') && f.key === 'welcome_message' && !v ? null : v;
    else conf[f.key] = v;
  }
  const keys = Object.keys(settings);
  if (keys.length) {
    await q('INSERT INTO guild_settings(guild_id) VALUES($1) ON CONFLICT DO NOTHING', [gid]);
    await q(`UPDATE guild_settings SET ${keys.map((k, i) => `${k}=$${i + 2}`).join(',')} WHERE guild_id=$1`, [gid, ...keys.map((k) => settings[k])]);
  }
  if (svc.fields.some((f) => f.store !== 'settings')) {
    await q(
      `INSERT INTO service_config(guild_id,service,config) VALUES($1,$2,$3)
       ON CONFLICT (guild_id,service) DO UPDATE SET config=EXCLUDED.config`, [gid, service, JSON.stringify(conf)]);
  }
}
