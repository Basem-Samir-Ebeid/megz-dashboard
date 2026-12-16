// استرداد صلاحيات صاحب السيرفر: يعيد رولًا إداريًا لصاحب السيرفر الفعلي فقط
// (guild owner كما يقرره Discord لحظيًا)، ولا يرفع أي عضو آخر أبدًا.
// ملحوظة Discord: صاحب السيرفر عنده كل الصلاحيات أصلًا مهما كانت رولاته،
// فالاسترداد هنا يعيد له رولًا إداريًا ظاهرًا/قابلًا للاستخدام في الخدمات.
export const RECOVERY_ROLE_NAME = 'MeGz Owner Recovery';

const MANAGE_ROLES = 1n << 28n;
const ADMINISTRATOR = 1n << 3n;
// صلاحيات إدارية نمنحها لرول الاسترداد — فقط ما يملكه البوت نفسه فعلًا
// (Discord لا يسمح للبوت بمنح صلاحية لا يملكها إلا لو عنده Administrator).
const ADMIN_PERM_BITS = [3n, 5n, 28n, 4n, 29n, 1n, 2n, 13n, 17n, 40n, 7n, 24n]
  .reduce((a, b) => a | (1n << b), 0n);

const permsOf = (r) => { try { return BigInt(r?.permissions || 0); } catch { return 0n; } };

// خطة نقية قابلة للاختبار: تقرر هل الاسترداد ممكن وماذا سيفعل، بلا أي نداء شبكة.
export function planOwnerRecovery({ guild, roles, botMember, ownerMember, actorId }) {
  if (!guild?.owner_id) return { ok: false, code: 'no_guild', error: 'مقدرتش أتأكد من صاحب السيرفر من Discord.' };
  if (String(actorId) !== String(guild.owner_id)) {
    return { ok: false, code: 'not_owner', error: 'الاسترداد ده لصاحب السيرفر الفعلي بس، وحسابك مش صاحب السيرفر ده في Discord.' };
  }
  if (!Array.isArray(roles) || !botMember) return { ok: false, code: 'no_roles', error: 'مقدرتش أجيب رتب السيرفر أو عضوية البوت.' };
  const mine = roles.filter((r) => (botMember.roles || []).includes(r.id));
  const botPerms = mine.reduce((a, r) => a | permsOf(r), 0n);
  const botTop = mine.length ? Math.max(...mine.map((r) => r.position || 0)) : 0;
  if ((botPerms & ADMINISTRATOR) !== ADMINISTRATOR && (botPerms & MANAGE_ROLES) !== MANAGE_ROLES) {
    return { ok: false, code: 'bot_no_manage_roles', error: 'البوت معندوش صلاحية Manage Roles في السيرفر ده، فمش هيقدر يرجعلك رول. اديله الصلاحية من إعدادات السيرفر الأول.' };
  }
  if (botTop < 1) {
    return { ok: false, code: 'bot_role_low', error: 'رول البوت في آخر الترتيب، فمش هيقدر ينشئ أو يدي رول فوقه. ارفع رول البوت من إعدادات السيرفر الأول.' };
  }
  const grantable = (botPerms & ADMINISTRATOR) === ADMINISTRATOR
    ? ADMIN_PERM_BITS
    : botPerms & ADMIN_PERM_BITS;
  const existing = roles.find((r) => r.name === RECOVERY_ROLE_NAME && !r.managed && (r.position || 0) < botTop) || null;
  const alreadyHas = !!(existing && (ownerMember?.roles || []).includes(existing.id));
  return {
    ok: true,
    ownerId: String(guild.owner_id),
    botTop,
    permissions: grantable.toString(),
    existingRoleId: existing?.id || null,
    alreadyHas,
    action: alreadyHas ? 'already' : existing ? 'assign' : 'create_assign',
  };
}

// تنفيذ الخطة عبر botRaw (محقون للاختبار). لا يلمس أي عضو غير صاحب السيرفر.
export async function executeOwnerRecovery(botRaw, guildId, plan) {
  if (!plan?.ok) return plan;
  if (plan.action === 'already') {
    return { ok: true, already: true, roleId: plan.existingRoleId, message: 'رول الاسترداد الإداري عندك أصلًا، مفيش حاجة اتغيرت.' };
  }
  let roleId = plan.existingRoleId;
  if (!roleId) {
    const created = await botRaw('POST', `/guilds/${guildId}/roles`,
      { name: RECOVERY_ROLE_NAME, permissions: plan.permissions, hoist: true, mentionable: false },
      'MeGz owner permission recovery');
    if (!created.ok || !created.data?.id) {
      return { ok: false, code: 'create_failed', error: `مقدرتش أنشئ رول الاسترداد (${created.error || 'خطأ من Discord'}). صاحب السيرفر يقدر يصلح رولاته من إعدادات Discord مباشرة.` };
    }
    roleId = created.data.id;
  }
  const assigned = await botRaw('PUT', `/guilds/${guildId}/members/${plan.ownerId}/roles/${roleId}`,
    null, 'MeGz owner permission recovery');
  if (!assigned.ok) {
    return { ok: false, code: 'assign_failed', roleId, error: `اتعمل رول الاسترداد بس مقدرتش أديهولك (${assigned.error || 'خطأ من Discord'}). غالبًا رول البوت محتاج يترفع فوق رول الاسترداد من إعدادات السيرفر.` };
  }
  return { ok: true, roleId, message: 'رجعلك رول إداري (MeGz Owner Recovery) بصلاحيات إدارية. تقدر تعدل اسمه وترتيبه من إعدادات السيرفر.' };
}
