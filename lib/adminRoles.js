import { q, ensure } from './db';
import { isOwner } from './platform';
import { gateOk } from './adminGate';

// أدوار لوحة الأدمن — إضافة فوق نظام المالك الحالي، مش بديل عنه:
// - owner: اللي في OWNER_IDS (نفس الدخول القديم بالظبط: جلسة Discord + كلمة سر اللوحة).
// - moderator: جلسة Discord + دور في admin_roles — عرض + موافقة/رفض دفع + تمديد/إيقاف اشتراك.
// - viewer: عرض بس.
// المشرف/المشاهد مش بيستخدموا كلمة سر المالك أبدًا (مشاركتها هتلغي فكرة الصلاحيات).
export const ADMIN_ROLES = ['moderator', 'viewer'];

const READ_OPS = ['guild_channels', 'coins_users', 'coins_top', 'coins_lookup'];
// المشرف: دفعات/اشتراكات + بحث تاريخي + ملاحظات ومهام.
// للمالك بس: الاسترداد وكوبون الاسترجاع (فلوس) والإجراءات الجماعية بشرائح
// (مراسلة باسم البوت + تمديد جماعي — نفس بوابة dm_owner). المشاهد: عرض بس،
// لا بحث في نصوص الشات/الدفعات القديمة ولا عروض استرداد.
const MODERATOR_OPS = [...READ_OPS, 'search_text', 'refund_quote', 'approve_payment', 'reject_payment', 'extend_sub', 'suspend_sub', 'resume_sub',
  'add_note', 'delete_note', 'add_task', 'toggle_task', 'delete_task'];

export function canDoOp(role, op) {
  if (role === 'owner') return true;
  if (role === 'moderator') return MODERATOR_OPS.includes(op);
  if (role === 'viewer') return READ_OPS.includes(op);
  return false;
}

// دور المستخدم: owner من البيئة، غيره من جدول admin_roles (أو null لو مالوش دور).
export async function getAdminRole(userId) {
  if (!userId) return null;
  if (isOwner(userId)) return 'owner';
  try {
    await ensure();
    const { rows } = await q('SELECT role FROM admin_roles WHERE user_id=$1', [String(userId)]);
    const role = rows[0]?.role;
    return ADMIN_ROLES.includes(role) ? role : null;
  } catch { return null; }
}

// فحص موحّد لطلبات الأدمن: بيرجع الدور لو مسموح، أو null.
// المالك لازم يعدّي بوابة كلمة السر زي قبل كده بالظبط؛ غيره يكفيه الدور.
export async function adminRoleForSession(s) {
  if (!s?.user?.id) return null;
  const role = await getAdminRole(s.user.id);
  if (!role) return null;
  if (role === 'owner' && !(await gateOk(s.id))) return null;
  return role;
}
