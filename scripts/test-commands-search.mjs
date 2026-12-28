// اختبار منطق بحث الأوامر: node scripts/test-commands-search.mjs
import assert from 'node:assert';
import { filterCommands, normalizeCommands } from '../lib/commandsSearch.js';

const data = [
  { name: 'ticket', desc: null, category: null, subs: [{ name: 'close' }, { name: null }, null] },
  { name: 'mute', description: 'كتم عضو', category: '🛡️ الإشراف' },
  { name: null, desc: 'بدون اسم' },
  null, 'junk', 42,
  { name: 'play', desc: 'تشغيل موسيقى', category: '🎤 الموسيقى', options: [{ name: 'query', required: true }, {}] },
];
assert.equal(normalizeCommands(data).length, 3);
assert.equal(filterCommands(data, 'ticket', '').length, 1); // الكراش الأصلي
assert.equal(filterCommands(data, 'TICKET', '').length, 1);
assert.equal(filterCommands(data, 'كتم', '').length, 1); // عربي
assert.equal(filterCommands(data, 'close', '').length, 1); // sub-command
assert.equal(filterCommands(data, '', '🎤 الموسيقى').length, 1);
assert.equal(filterCommands(data, '', '').length, 3);
assert.equal(filterCommands(null, 'x', '').length, 0);
assert.equal(filterCommands(data, null, null).length, 3);
console.log('commands search: all tests passed');
