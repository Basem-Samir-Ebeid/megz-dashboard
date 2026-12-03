// ⚠️ LEGACY / FALLBACK ONLY — لم يعد المصدر الأساسي لقائمة الأوامر.
// المصدر الأساسي دلوقتي: البوت بينشر قائمته الحقيقية في جدول bot_meta
// (المفتاح 'commands') عند الإقلاع، و lib/commandsData.js بيقرأها من هناك.
// السكربت ده بيولّد lib/commands.json بس كنسخة احتياطية (fallback) لو صف
// bot_meta مش موجود — شغّله يدويًا من وقت للتاني عشان النسخة الاحتياطية تفضل قريبة.
// يولّد lib/commands.json من ملفات أوامر البوت (ريبو megz-bot).
// الاستخدام: node scripts/gen-commands.mjs [مسار ريبو البوت]  (افتراضي ../bk)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const botRoot = path.resolve(process.argv[2] || '../bk');
const req = createRequire(path.join(botRoot, 'package.json'));
const dir = path.join(botRoot, 'src/commands');
const out = [];
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.js'))) {
  let cmds;
  try { cmds = req(path.join(dir, f)); } catch (e) { console.error('تخطّي', f, e.message); continue; }
  for (const c of Array.isArray(cmds) ? cmds : [cmds]) {
    try {
      const j = c.data.toJSON();
      const subOf = (o) => (o.options || []).map((s) => ({ name: s.name, desc: s.description || '',
        options: (s.options || []).map((p) => ({ name: p.name, desc: p.description || '', required: !!p.required })) }));
      out.push({ name: j.name, desc: j.description || '', category: c.category || 'أخرى',
        options: (j.options || []).filter((o) => o.type !== 1 && o.type !== 2).map((p) => ({ name: p.name, desc: p.description || '', required: !!p.required })),
        subs: (j.options || []).filter((o) => o.type === 1).map((s) => ({ name: s.name, desc: s.description || '', options: (s.options || []).map((p) => ({ name: p.name, desc: p.description || '', required: !!p.required })) })) });
    } catch {}
  }
}
out.sort((a, b) => a.category.localeCompare(b.category, 'ar') || a.name.localeCompare(b.name));
fs.mkdirSync(new URL('../lib', import.meta.url).pathname, { recursive: true });
fs.writeFileSync(new URL('../lib/commands.json', import.meta.url), JSON.stringify(out, null, 1));
const cats = {}; for (const c of out) cats[c.category] = (cats[c.category] || 0) + 1;
console.log(`${out.length} أمر في ${Object.keys(cats).length} فئة:`, cats);
