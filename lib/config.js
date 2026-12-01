import crypto from 'crypto';
import { q, ensure } from './db';
import { SVC } from './schema';
import WT from './welcomeTemplates.js';
import { getUnlocks } from './coins';

const SNOW = /^\d{17,20}$/;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const NOSTORE = new Set(['welcomepreview']);
const MSG0 = () => ({ content: '', embeds: [] });
const defaultOf = (f) => f.def ?? ({ bool: false, template: -1, number: f.min ?? 0, list: [], roles: [], channels: [], vchannels: [], logevents: {}, message: MSG0(), color: '#7c5cff', image: '', hidden: '' }[f.type] ?? (/^(channel|voice|category|role)$/.test(f.type) ? null : ''));
const hexc = (v, d) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d);
const url = (v) => (typeof v === 'string' && /^https?:\/\//.test(v.trim()) ? v.trim().slice(0, 500) : '');
const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

function meaningful(sub, val) {
  switch (sub.type) {
    case 'text': case 'textarea': return !!val;
    case 'role': case 'channel': case 'voice': case 'category': return !!val;
    case 'roles': case 'channels': case 'vchannels': case 'list': return Array.isArray(val) && val.length > 0;
    case 'message': return !!(val && (val.content || val.embeds?.some((e) => e.title || e.description || e.image)));
    default: return false;
  }
}

export function clean(f, v, unl) {
  switch (f.type) {
    case 'channel': case 'voice': case 'category': case 'role':
      return typeof v === 'string' && SNOW.test(v) ? v : null;
    case 'bool': return !!v;
    case 'number': {
      const n = Number(v);
      return Number.isFinite(n) ? clamp(Math.round(n), f.min ?? 0, f.max ?? 1e9) : defaultOf(f);
    }
    case 'select': return f.options.some(([k]) => k === String(v)) ? String(v) : defaultOf(f);
    case 'text': case 'textarea': return str(v, f.max || (f.type === 'text' ? 200 : 1000));
    case 'imageurl': return url(v);
    case 'template': { const n = Number(v); return Number.isInteger(n) && n >= 0 && n < WT.COUNT && (WT.tierOf(n) === 'free' || (unl && unl.has(n))) ? n : -1; }
    case 'color': return hexc(v, defaultOf(f));
    case 'image': return typeof v === 'string' && /^data:image\/(png|jpe?g|gif|webp);base64,/.test(v) && v.length < 1.5e6 ? v : '';
    case 'roles': return Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && SNOW.test(x)))].slice(0, 25) : [];
    case 'channels': case 'vchannels': return Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && SNOW.test(x)))].slice(0, 50) : [];
    case 'logevents': {
      const out = {};
      for (const [, evs] of f.groups) for (const [k] of evs) {
        const e = v?.[k] || {};
        out[k] = { on: e.on !== false, channel: typeof e.channel === 'string' && SNOW.test(e.channel) ? e.channel : null, color: hexc(e.color, '#8b43f9') };
      }
      return out;
    }
    case 'adhan': return typeof v === 'string' && /^\d{1,10}$/.test(v) ? v : '';
    case 'hidden': return typeof v === 'string' && /^[a-f0-9]{8}$/.test(v) ? v : crypto.randomBytes(4).toString('hex');
    case 'message': {
      const m = v && typeof v === 'object' ? v : {};
      return {
        content: str(m.content, 2000),
        embeds: (Array.isArray(m.embeds) ? m.embeds : []).slice(0, 3).map((e) => ({
          title: str(e?.title, 256), description: str(e?.description, 4000), color: hexc(e?.color, '#7c5cff'),
          image: url(e?.image), thumbnail: url(e?.thumbnail), footer: str(e?.footer, 200),
        })).filter((e) => e.title || e.description || e.image || e.thumbnail || e.footer),
      };
    }
    case 'list': {
      if (!Array.isArray(v)) return [];
      return v.slice(0, f.max || 20)
        .map((it) => Object.fromEntries(f.item.map((sub) => [sub.key, clean(sub, it?.[sub.key])])))
        .filter((it) => f.item.some((sub) => meaningful(sub, it[sub.key])));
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
  return Object.fromEntries(svc.fields.filter((f) => !NOSTORE.has(f.type)).map((f) => {
    const raw = f.store === 'settings' ? st?.[f.key] : conf[f.key];
    return [f.key, raw === undefined || raw === null ? defaultOf(f) : raw];
  }));
}

export async function saveValues(gid, service, values) {
  await ensure();
  const svc = SVC[service];
  const settings = {}, conf = {};
  const unl = svc.fields.some((f) => f.type === 'template') ? new Set(await getUnlocks(gid).catch(() => [])) : null;
  for (const f of svc.fields) {
    if (NOSTORE.has(f.type)) continue;
    const v = clean(f, values[f.key], unl);
    if (f.store === 'settings') settings[f.key] = v;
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
