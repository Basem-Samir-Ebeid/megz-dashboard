import { TICKETAI_STARTER } from './ticketai-starter';
// مفاتيح كانت «وهمية» في تدقيق 2026-12-29 والبوت بيوصّلها بالتوازي، فالحقول
// بتفضل في الواجهة زي ما هي (مش مكررة ولا بلا معنى): economy.bank_interest_*
// وbackup.restore_preset/include_* وverify.audio_captcha_enabled و
// activity.retention_days/statrole_sweep_minutes وevents.announcement_channel.
// fun.tweet_name وmusic.sources_off مش حقول داشبورد أصلًا في السكيما دي.
// تعريف كل الخدمات (بيانات بس — بيستخدمها السيرفر والمتصفح)
const CH = 'channel', VC = 'voice', CAT = 'category', RL = 'role';
const hidden = { key: 'id', type: 'hidden' };
const ACTIONS_NUKE = [['none', 'لا إجراء'], ['remove_admin', 'إزالة رتب الإدارة من الفاعل'], ['kick', 'طرد الفاعل'], ['ban', 'حظر الفاعل']];

export const CATEGORIES = [
  ['core', '⭐ الميزات الأساسية'],
  ['messages', '💬 الرسائل والأعضاء'],
  ['auto', '⚡ الإجراءات الآلية والعامة'],
  ['security', '🛡️ الإشراف والأمان'],
  ['server', '🗂️ إدارة السيرفر'],
  ['fun', '🎮 الترفيه والتفاعل'],
  ['islamic', '🕌 الخدمات الإسلامية'],
  ['bot', '🤖 المظهر'],
];

// متغيرات الرسائل
const U = [['user', 'منشن المستخدم'], ['userName', 'اسم المستخدم'], ['userCreatedDate', 'تاريخ إنشاء الحساب'], ['userCreatedDays', 'عمر الحساب بالأيام'], ['serverName', 'اسم السيرفر'], ['memberCount', 'عدد الأعضاء']];
const J = [['joinedDate', 'تاريخ الانضمام'], ['joinedDays', 'أيام العضوية']];
const msg = (key, label, vars, extra = {}) => ({ key, type: 'message', label, vars, ...extra });

const MSG_LIST = (components) => ({
  key: 'messages', type: 'list', max: 30, label: components ? 'رسائل المكونات' : 'رسائل الأمبد', addLabel: 'إنشاء رسالة', itemTitle: 'name',
  item: [
    hidden,
    { key: 'name', type: 'text', max: 60, label: 'اسم الرسالة (للتنظيم)' },
    msg('message', 'محتوى الرسالة', [['serverName', 'اسم السيرفر']]),
    ...(components ? [
      { key: 'style', type: 'select', def: 'buttons', label: 'نوع المكونات', options: [['buttons', 'أزرار'], ['menu', 'قائمة اختيار']] },
      { key: 'placeholder', type: 'text', max: 100, label: 'نص القائمة (لو قائمة اختيار)' },
      {
        key: 'items', type: 'list', max: 25, label: 'الأزرار / الخيارات', addLabel: 'إضافة', itemTitle: 'label',
        item: [
          { key: 'label', type: 'text', max: 80, label: 'النص' },
          { key: 'emoji', type: 'text', max: 8, label: 'إيموجي (اختياري)' },
          { key: 'kind', type: 'select', def: 'reply', label: 'عند الضغط', options: [['reply', 'رد برسالة'], ['role', 'إعطاء/إزالة رتبة'], ['link', 'فتح رابط (للأزرار)']] },
          { key: 'reply', type: 'textarea', max: 1000, label: 'نص الرد (خاص بالعضو)' },
          { key: 'role', type: RL, label: 'الرتبة' },
          { key: 'url', type: 'text', max: 300, label: 'الرابط' },
        ],
      },
    ] : []),
  ],
  itemAction: { key: 'post_panel', label: 'إرسال' },
});

export const SVC = {
  // ===== الميزات الأساسية =====
  moderation: {
    cat: 'core', icon: '⚖️', title: 'الإشراف',
    desc: 'التحذيرات والإجراء التلقائي لما العضو يوصل لعدد معين.',
    commands: ['/mod ban', '/mod tempban', '/mod cases', '/mod unban', '/mod kick', '/mod timeout', '/mod untimeout', '/mod warn', '/mod warnings', '/mod clearwarns', '/mod clear', '/mod lock', '/mod unlock', '/mod slowmode', '/mod autopurge', '/mod case', '/mod massban', '/mod softban'],
    fields: [
      { key: 'warn_threshold', type: 'number', min: 1, max: 10, def: 3, label: 'عدد التحذيرات قبل الإجراء' },
      { key: 'warn_action', type: 'select', def: 'timeout', label: 'الإجراء التلقائي', options: [['timeout', 'تايم أوت'], ['kick', 'طرد'], ['ban', 'حظر'], ['none', 'بدون إجراء']] },
      { key: 'timeout_minutes', type: 'number', min: 1, max: 40320, def: 60, label: 'مدة التايم أوت (دقائق)' },
    ],
  },
  general: {
    cat: 'core', icon: '🧰', title: 'العامة',
    desc: 'أوامر معلومات ومساعدة للسيرفر والأعضاء.',
    commands: ['/help', '/ping', '/botinfo', '/serverinfo', '/userinfo', '/avatar', '/say', '/poll'], fields: [],
  },
  levels: {
    cat: 'core', icon: '⭐', title: 'المستويات',
    desc: 'XP على الكتابة والصوت، رسائل ترقية، مضاعفات خبرة ورتب مكافأة.',
    commands: ['/eco rank', '/eco top'],
    fields: [
      { key: 'xp_min', type: 'number', min: 1, max: 500, def: 15, label: 'أقل XP للرسالة' },
      { key: 'xp_max', type: 'number', min: 1, max: 500, def: 25, label: 'أعلى XP للرسالة' },
      { key: 'voice_xp', type: 'number', min: 0, max: 100, def: 10, label: 'XP الصوت في الدقيقة (0 = معطّل)' },
      { key: 'ignore_channels', type: 'channels', label: 'رومات مستثناة من النقاط' },
      { key: 'ignore_roles', type: 'roles', label: 'رتب مستثناة من النقاط' },
      { key: 'announce', type: 'bool', def: true, label: 'إعلان الترقية' },
      { key: 'levelup_channel', type: CH, label: 'روم إعلانات المستويات (فاضي = نفس الروم)' },
      msg('levelup_msg', 'رسالة رفع المستوى (الكتابة)', [['user', 'منشن المستخدم'], ['userName', 'اسم المستخدم'], ['oldLevel', 'المستوى السابق'], ['newLevel', 'المستوى الجديد']]),
      msg('voice_levelup_msg', 'رسالة رفع المستوى (الصوت)', [['user', 'منشن المستخدم'], ['userName', 'اسم المستخدم'], ['oldLevel', 'المستوى السابق'], ['newLevel', 'المستوى الجديد']]),
      msg('reward_msg', 'رسالة رتبة المكافأة', [['user', 'منشن المستخدم'], ['userName', 'اسم المستخدم'], ['roleName', 'اسم الرتبة'], ['level', 'المستوى']]),
      {
        key: 'multipliers', type: 'list', max: 15, label: 'معدل الخبرة حسب الرتبة', addLabel: 'إضافة معدل',
        item: [{ key: 'role', type: RL, label: 'الرتبة' }, { key: 'mult', type: 'select', def: '2', label: 'المعدل', options: [['0.25', '0.25x'], ['0.5', '0.5x'], ['0.75', '0.75x'], ['1.5', '1.5x'], ['2', '2x'], ['2.5', '2.5x'], ['3', '3x']] }],
      },
      { key: 'rewards', type: 'list', max: 20, label: 'رتب مكافأة المستويات (كتابة)', addLabel: 'إضافة مكافأة', item: [{ key: 'level', type: 'number', min: 1, max: 500, def: 5, label: 'عند المستوى' }, { key: 'role', type: RL, label: 'الرتبة' }] },
      { key: 'voice_rewards', type: 'list', max: 20, label: 'رتب مكافأة المستويات (صوت)', addLabel: 'إضافة مكافأة', item: [{ key: 'level', type: 'number', min: 1, max: 500, def: 5, label: 'عند المستوى الصوتي' }, { key: 'role', type: RL, label: 'الرتبة' }] },
    ],
  },
  welcome: {
    cat: 'core', icon: '👋', title: 'الترحيب والمغادرة',
    desc: 'رسائل ترحيب ومغادرة بمحرر كامل، صورة ترحيب مصممة، رتب تلقائية ورسالة خاصة.',
    fields: [
      { key: 'welcome_channel', type: CH, store: 'settings', label: 'روم الترحيب' },
      msg('welcome_msg', 'رسالة الترحيب', U, { hint: 'لو سيبتها فاضية بتتبعت الرسالة الافتراضية.' }),
      { key: 'image_enabled', type: 'bool', def: false, label: 'إرسال صورة ترحيب مع الرسالة' },
      { key: 'image_template', type: 'template', def: -1, label: 'قالب الصورة', hint: 'اختار قالب من المعرض (1500 قالب). من غير قالب = الشكل الكلاسيك.' },
      { key: 'image_bg_file', type: 'image', def: '', label: 'ارفع خلفية خاصة بيك (اختياري)', hint: 'بتتحط مكان خلفية القالب. الأفضل 1024×420، حد أقصى حوالي 1MB.' },
      { key: 'image_accent_custom', type: 'bool', def: false, label: 'استخدم ألوان مخصصة بدل ألوان القالب', hint: 'لو مقفول، القالب بيستخدم ألوانه الأصلية.' },
      { key: 'image_title', type: 'text', max: 34, def: 'أهلاً بك في {serverName}', label: 'عنوان الصورة (قصير، بدون إيموجي)', hint: 'متغيرات: {userName} {serverName} {memberCount}' },
      { key: 'image_subtitle', type: 'text', max: 64, def: 'أنت العضو رقم {memberCount}', label: 'النص الفرعي' },
      { key: 'image_bg', type: 'imageurl', def: '', label: 'رابط الخلفية (صورة https)', hint: 'فاضي = خلفية متدرجة جاهزة. الأفضل 1024×420.' },
      { key: 'image_text_color', type: 'color', def: '#ffffff', label: 'لون النص' },
      { key: 'image_accent', type: 'color', def: '#7c5cff', label: 'اللون المميز (الاسم والإطار)' },
      { key: 'image_avatar', type: 'bool', def: true, label: 'إظهار صورة العضو' },
      { key: 'image_shape', type: 'select', def: 'circle', label: 'شكل الصورة', options: [['circle', 'دائرة'], ['square', 'مربع']] },
      { key: '_preview', type: 'welcomepreview', label: 'معاينة الصورة (تقريبية)' },
      { key: 'leave_channel', type: CH, store: 'settings', label: 'روم المغادرة' },
      msg('leave_msg', 'رسالة المغادرة', [...U, ...J]),
      { key: 'autorole', type: RL, store: 'settings', label: 'الرتبة التلقائية للأعضاء', hint: 'لازم تكون أقل من رتبة البوت.' },
      { key: 'autorole_bots', type: RL, label: 'الرتبة التلقائية للبوتات' },
      { key: 'dm_enabled', type: 'bool', label: 'إرسال رسالة خاصة للعضو الجديد', def: false },
      msg('dm_msg', 'الرسالة الخاصة', U),
    ],
  },
  reactionroles: {
    cat: 'core', icon: '🎭', title: 'ريأكشن رولز',
    desc: 'لوحات بأزرار، العضو يضغط ياخد الرتبة أو يشيلها.',
    fields: [
      { key: 'rr_require_approval', type: 'bool', def: false, label: 'طلبات الرتب بموافقة الإدارة', hint: 'لما العضو يضغط زر رتبة جديدة، الطلب بيروح للإدارة للموافقة قبل ما ياخدها — والرفض بيخليه زي ما هو. إزالة الرتبة بتتم فورًا من غير موافقة.' },
      { key: 'rr_approval_channel', type: CH, label: 'روم طلبات الموافقة', hint: 'طلبات الموافقة بتتبعت في الروم دي. لو فاضية، بتتبعت لروم السجلات، ولو مش متضبطة بتروح لصاحب السيرفر في الخاص.' },
      { key: 'rr_approver_role', type: RL, label: 'رتبة المُوافقين على الطلبات', hint: 'أعضاء الرتبة دي بيتمنشنوا مع كل طلب ويقدروا يوافقوا أو يرفضوا، بالإضافة لصاحب السيرفر ومن معهم صلاحيات الإدارة.' },
      {
      key: 'panels', type: 'list', max: 10, label: 'اللوحات', addLabel: 'إضافة لوحة', itemTitle: 'title',
      item: [hidden, { key: 'title', type: 'text', max: 100, label: 'عنوان اللوحة', def: 'اختار رتبتك' }, { key: 'description', type: 'textarea', max: 500, label: 'الوصف', def: 'اضغط على الزر لتحصل على الرتبة أو تزيلها.' }, { key: 'roles', type: 'roles', label: 'الرتب (حتى 25)' }, { key: 'exclusive', type: 'bool', label: 'رتبة واحدة بس في المرة', def: false }],
      itemAction: { key: 'post_panel', label: 'إرسال اللوحة' },
    }],
  },
  giveaways: {
    cat: 'core', icon: '🎁', title: 'قيف اواي',
    desc: 'سحوبات بزر مشاركة، رسائل بداية ونهاية مخصصة، وتنبيه خاص للفايزين.',
    commands: ['/giveaway start', '/giveaway end', '/giveaway reroll'],
    extra: 'giveaways',
    fields: [
      msg('start_msg', 'رسالة بدء السحب', [['prize', 'الجائزة'], ['starEmoji', 'الإيموجي'], ['hoster', 'منظم السحب'], ['endsAt', 'موعد الانتهاء'], ['winners', 'عدد الفايزين'], ['duration', 'مدة السحب (أو اكتب [مدة المسابقة])'], ['minutes', 'المدة بالدقائق']], { hint: 'فاضية = الرسالة الافتراضية.' }),
      msg('end_msg', 'رسالة انتهاء السحب', [['prize', 'الجائزة'], ['winners', 'الفايزين'], ['winnersCount', 'عددهم']]),
      { key: 'dm_winners', type: 'bool', def: false, label: 'إرسال رسالة خاصة للفايزين' },
    ],
    actions: [{
      key: 'create_giveaway', label: 'بدء سحب جديد',
      fields: [
        { key: 'channel', type: CH, label: 'الروم', required: true },
        { key: 'prize', type: 'text', max: 200, label: 'الجائزة', required: true },
        { key: 'minutes', type: 'number', min: 1, max: 43200, def: 60, label: 'المدة (دقائق)' },
        { key: 'winners', type: 'number', min: 1, max: 20, def: 1, label: 'عدد الفايزين' },
      ],
    }],
  },

  // ===== الرسائل =====
  embeds: {
    cat: 'messages', icon: '🧾', title: 'رسائل الأمبد',
    desc: 'صمّم رسالة بعنوان وصور وألوان، وأرسلها في أي روم وأعد استخدامها.',
    fields: [MSG_LIST(false)],
    actions: [{
      key: 'send_embed', label: 'إرسال سريع',
      fields: [
        { key: 'channel', type: CH, label: 'الروم', required: true },
        { key: 'title', type: 'text', max: 256, label: 'العنوان' },
        { key: 'description', type: 'textarea', max: 2000, label: 'المحتوى', required: true },
        { key: 'color', type: 'color', def: '#7c5cff', label: 'اللون' },
        { key: 'image', type: 'text', max: 500, label: 'رابط صورة (اختياري)' },
        { key: 'footer', type: 'text', max: 200, label: 'نص أسفل الرسالة (اختياري)' },
      ],
    }],
  },
  components: {
    cat: 'messages', icon: '🧩', title: 'رسائل المكونات',
    desc: 'رسائل بأزرار وقوائم اختيار: ردود خاصة أو رتب أو روابط.',
    fields: [MSG_LIST(true)],
  },

  // ===== آلية =====
  autoreply: {
    cat: 'auto', icon: '↪️', title: 'الرد التلقائي',
    desc: 'حدد كلمة أو جملة، والبوت يرد برسالتك تلقائيًا كل ما حد يكتبها.',
    fields: [{
      key: 'rules', type: 'list', max: 50, label: 'الردود', addLabel: 'إضافة رد', itemTitle: 'trigger',
      item: [
        { key: 'trigger', type: 'text', max: 100, label: 'لو كتب' },
        { key: 'response', type: 'textarea', max: 1000, label: 'رد بـ' },
        { key: 'mode', type: 'select', label: 'المطابقة', def: 'contains', options: [['contains', 'تحتوي على الكلمة'], ['exact', 'تطابق تمامًا']] },
      ],
    }],
  },
  autoactions: {
    cat: 'auto', icon: '⚙️', title: 'الإجراءات الآلية',
    desc: 'قواعد «عندما يحدث كذا + شروط → نفّذ إجراءات»: رياكشن، رد، رتب، حذف، تايم أوت.',
    fields: [{
      key: 'rules', type: 'list', max: 30, label: 'القواعد', addLabel: 'إنشاء إجراء آلي', itemTitle: 'name',
      item: [
        hidden,
        { key: 'name', type: 'text', max: 60, label: 'اسم الإجراء' },
        { key: 'enabled', type: 'bool', def: true, label: 'مفعّل' },
        { key: 'trigger', type: 'select', def: 'message', label: 'عندما', options: [['message', 'يتم إرسال رسالة'], ['member_join', 'ينضم عضو'], ['member_leave', 'يغادر عضو'], ['voice_join', 'عضو يدخل روم صوتي'], ['boost', 'عضو يعمل بوست']] },
        { key: 'keyword', type: 'text', max: 100, label: 'الكلمة المطلوبة في الرسالة (اختياري)' },
        { key: 'match', type: 'select', def: 'contains', label: 'المطابقة', options: [['contains', 'تحتوي'], ['exact', 'تطابق تمامًا']] },
        { key: 'cond_channels', type: 'channels', label: 'شرط: حدث في واحد من هذه الرومات (فاضي = كل الرومات)' },
        { key: 'cond_roles', type: 'roles', label: 'شرط: العضو يمتلك واحدة من هذه الرتب (فاضي = أي عضو)' },
        {
          key: 'actions', type: 'list', max: 10, label: 'الإجراءات', addLabel: 'إضافة إجراء', itemTitle: 'type',
          item: [
            { key: 'type', type: 'select', def: 'react', label: 'الإجراء', options: [['react', 'وضع رياكشن على الرسالة'], ['send', 'إرسال رسالة'], ['dm', 'رسالة خاصة للعضو'], ['role_add', 'إعطاء رتبة'], ['role_remove', 'إزالة رتبة'], ['delete', 'حذف الرسالة'], ['timeout', 'تايم أوت']] },
            { key: 'emojis', type: 'text', max: 100, label: 'الإيموجي (بينهم مسافة)' },
            { key: 'text', type: 'textarea', max: 1000, label: 'النص (متغيرات: [user] [userName] [serverName])' },
            { key: 'channel', type: CH, label: 'الروم (فاضي = نفس الروم)' },
            { key: 'role', type: RL, label: 'الرتبة' },
            { key: 'minutes', type: 'number', min: 1, max: 40320, def: 5, label: 'مدة التايم أوت (دقائق)' },
          ],
        },
      ],
    }],
  },

  // ===== الإشراف والأمان =====
  protection: {
    cat: 'security', icon: '🛡️', title: 'الحماية',
    desc: 'حماية السيرفر من حذف الرتب والرومات والحظر الجماعي، وحماية من البوتات والحسابات الجديدة والهجمات الجماعية.',
    note: 'حماية الحذف والحظر محتاجة صلاحية View Audit Log للبوت. ضع «0» في الحد لتعطيل النوع.',
    fields: [
      { key: 'reset_hours', type: 'number', min: 1, max: 168, def: 24, label: 'إعادة تعيين العدّاد كل (ساعات)' },
      { key: 'roles_limit', type: 'number', min: 0, max: 50, def: 0, label: 'الرتب: عدد الحذف المسموح' },
      { key: 'roles_action', type: 'select', def: 'remove_admin', label: 'الرتب: الإجراء', options: ACTIONS_NUKE },
      { key: 'channels_limit', type: 'number', min: 0, max: 50, def: 0, label: 'الرومات: عدد الحذف المسموح' },
      { key: 'channels_action', type: 'select', def: 'remove_admin', label: 'الرومات: الإجراء', options: ACTIONS_NUKE },
      { key: 'bans_limit', type: 'number', min: 0, max: 50, def: 0, label: 'الحظر: عدد الحظر المسموح' },
      { key: 'bans_action', type: 'select', def: 'remove_admin', label: 'الحظر: الإجراء', options: ACTIONS_NUKE },
      { key: 'emojis_limit', type: 'number', min: 0, max: 50, def: 0, label: 'الإيموجي: عدد الحذف المسموح' },
      { key: 'emojis_action', type: 'select', def: 'remove_admin', label: 'الإيموجي: الإجراء', options: ACTIONS_NUKE },
      { key: 'whitelist', type: 'text', max: 300, def: '', label: 'مستخدمين موثوقين (IDs بفاصلة)' },
      { key: 'block_bots', type: 'bool', label: 'طرد أي بوت يتضاف', def: false },
      { key: 'allowed_bots', type: 'text', max: 300, label: 'بوتات مسموحة (IDs بفاصلة)', def: '' },
      { key: 'min_account_days', type: 'number', min: 0, max: 365, def: 0, label: 'أقل عمر للحساب بالأيام (0 = معطّل)' },
      { key: 'raid_enabled', type: 'bool', label: 'الحماية من الهجوم الجماعي', def: false },
      { key: 'raid_joins', type: 'number', min: 3, max: 50, def: 8, label: 'عدد الداخلين المشبوه' },
      { key: 'raid_seconds', type: 'number', min: 5, max: 120, def: 15, label: 'خلال كام ثانية' },
      { key: 'raid_minutes', type: 'number', min: 1, max: 60, def: 5, label: 'مدة طرد الداخلين الجدد (دقائق)' },
      { key: 'owner_dm_alerts', type: 'bool', def: true, label: 'تنبيهات الحماية في خاص مالك السيرفر', hint: 'بيبعت نسخة من تنبيهات الحماية والهجمات لمالك السيرفر في الخاص، غير روم السجل.' },
      { key: 'econ_alert_amount', type: 'number', min: 0, max: 100000000, def: 100000, label: 'حد تنبيه قفزة الرصيد (عملات)', hint: 'لو رصيد عضو زاد بالمبلغ ده أو أكتر خلال ١٠ دقايق، بيتبعت تنبيه شذوذ اقتصاد لمالك السيرفر. 0 = معطّل.' },
    ],
  },
  automod: {
    cat: 'security', icon: '🤖', title: 'الرقابة التلقائية',
    desc: 'منع الروابط والكلمات والسبام والتكرار والمنشنات الجماعية والإيموجي والحروف الكبيرة.',
    fields: [
      { key: 'action', type: 'select', def: 'delete', label: 'الإجراء عند المخالفة', options: [['delete', 'حذف الرسالة فقط'], ['warn', 'حذف + تحذير'], ['timeout', 'حذف + تايم أوت']] },
      { key: 'timeout_minutes', type: 'number', min: 1, max: 40320, def: 5, label: 'مدة التايم أوت (دقائق)' },
      { key: 'automod_links', type: 'bool', store: 'settings', label: 'منع الروابط والدعوات', def: false },
      { key: 'automod_spam', type: 'bool', store: 'settings', label: 'منع السبام (6 رسائل في 5 ثواني)', def: false },
      { key: 'automod_words', type: 'text', store: 'settings', max: 1000, label: 'كلمات ممنوعة', hint: 'افصل بينهم بفاصلة.', def: '' },
      { key: 'automod_words_smart', type: 'bool', store: 'settings', label: 'فلتر عربي ذكي (تشكيل/فرانكو/تكرار حروف)', hint: 'بيكشف التهرب زي كلـــب وkalb وk4lb وفصل الحروف.', def: true },
      { key: 'repeat_on', type: 'bool', def: false, label: 'منع الرسائل المكررة' },
      { key: 'repeat_count', type: 'number', min: 2, max: 10, def: 3, label: 'عدد التكرار المسموح' },
      { key: 'mentions_on', type: 'bool', def: false, label: 'منع المنشنات الجماعية' },
      { key: 'mentions_limit', type: 'number', min: 2, max: 30, def: 5, label: 'أقصى عدد منشنات' },
      { key: 'emoji_on', type: 'bool', def: false, label: 'منع الإيموجي الكتير' },
      { key: 'emoji_limit', type: 'number', min: 3, max: 50, def: 10, label: 'أقصى عدد إيموجي' },
      { key: 'caps_on', type: 'bool', def: false, label: 'منع الحروف الكبيرة (إنجليزي)' },
      { key: 'caps_percent', type: 'number', min: 30, max: 100, def: 70, label: 'نسبة الحروف الكبيرة %' },
      { key: 'exempt_channels', type: 'channels', label: 'رومات مستثناة' },
      { key: 'exempt_roles', type: 'roles', label: 'رتب مستثناة' },
    ],
  },
  backup: {
    cat: 'security', icon: '💾', title: 'النسخة الاحتياطية',
    desc: 'نسخ احتياطية لهيكل السيرفر (الرتب والرومات والصلاحيات) وإعدادات البوت، بجدول تلقائي. النسخ بتتشارك وتتطبّق على سيرفرات تانية بأكواد القوالب.',
    note: 'النسخ دلوقتي بتشمل إعدادات البوت كمان، وبتتحمّل كملف JSON. تقدر تعمل معاينة واستعادة للرتب والرومات الناقصة بس (بدون حذف أو تعديل)، أو تنشئ «كود قالب» لأي نسخة وتطبّقه على سيرفر تاني من نفس الصفحة.',
    extra: 'backups',
    fields: [
      { key: 'auto', type: 'bool', label: 'نسخ احتياطي تلقائي', def: false },
      { key: 'interval_hours', type: 'number', min: 1, max: 168, def: 24, label: 'كل كام ساعة' },
      { key: 'keep', type: 'number', min: 1, max: 10, def: 5, label: 'عدد النسخ المحفوظة' },
    ],
    actions: [{ key: 'create_backup', label: 'إنشاء نسخة الآن', fields: [] }],
  },

  // ===== إدارة السيرفر =====
  boosts: {
    cat: 'server', icon: '💎', title: 'البوستات',
    desc: 'رسالة شكر لما عضو يعمل بوست للسيرفر، مع رتبة مكافأة.',
    fields: [
      { key: 'channel', type: CH, label: 'روم رسائل البوست' },
      { key: 'role', type: RL, label: 'رتبة تتعطى للبوستر' },
      msg('message', 'رسالة الشكر', [...U, ['boostCount', 'عدد البوستات']]),
    ],
  },
  colors: {
    cat: 'server', icon: '🎨', title: 'الألوان',
    desc: 'العضو يختار لون اسمه من رتب الألوان (لون واحد في المرة).',
    fields: [{
      key: 'panels', type: 'list', max: 5, label: 'لوحات الألوان', addLabel: 'إضافة لوحة', itemTitle: 'title',
      item: [hidden, { key: 'title', type: 'text', max: 100, label: 'عنوان اللوحة', def: 'اختار لونك' }, { key: 'description', type: 'textarea', max: 500, label: 'الوصف', def: 'اضغط على اللون اللي يعجبك.' }, { key: 'roles', type: 'roles', label: 'رتب الألوان (حتى 25)' }, { key: 'approval', type: 'bool', def: false, label: 'الاختيار بموافقة الإدارة (العضو يطلب والإدارة تقبل/ترفض)' }, { key: 'review_channel', type: CH, label: 'روم مراجعة الطلبات (لازم مع الموافقة)' }, { key: 'approver_role', type: RL, label: 'رتبة الإدارة اللي بتتمنشن وتقدر تقبل (اختياري)' }],
      itemAction: { key: 'post_panel', label: 'إرسال اللوحة' },
    }],
  },
  stats: {
    cat: 'server', icon: '📈', title: 'رومات الإحصائيات',
    desc: 'رومات صوتية بتعرض عدد الأعضاء والبوتات والمتواجدين في الصوت (بتتحدّث كل 10 دقايق).',
    note: 'اعمل رومات صوتية فاضية وامنع الكل من الدخول فيها، وبعدين اختارها هنا.',
    fields: [
      { key: 'members_channel', type: VC, label: 'روم عدد الأعضاء' },
      { key: 'bots_channel', type: VC, label: 'روم عدد البوتات' },
      { key: 'voice_channel', type: VC, label: 'روم المتواجدين في الصوت' },
    ],
  },
  createrooms: {
    cat: 'server', icon: '➕', title: 'إنشاء الرومات',
    desc: 'إنشاء عدد من الرومات النصية أو الصوتية مرة واحدة، باسم أساسي مرقّم أو بأسماء إنجليزية عشوائية.',
    extra: 'createrooms',
    fields: [],
  },

  // ===== ترفيه =====
  economy: {
    cat: 'fun', icon: '💰', title: 'الاقتصاد',
    desc: 'عملات، مكافأة يومية، شغل، تحويل، ومقامرة.',
    commands: ['/eco balance', '/eco daily', '/eco work', '/eco pay', '/eco gamble', '/eco bank', '/store', '/eco rob'],
    fields: [
      { key: 'daily_min', type: 'number', min: 1, max: 100000, def: 200, label: 'أقل مكافأة يومية' },
      { key: 'daily_max', type: 'number', min: 1, max: 100000, def: 300, label: 'أعلى مكافأة يومية' },
      { key: 'work_min', type: 'number', min: 1, max: 100000, def: 50, label: 'أقل أجر شغل' },
      { key: 'work_max', type: 'number', min: 1, max: 100000, def: 150, label: 'أعلى أجر شغل' },
    ],
  },

  // ===== المظهر =====
  appearance: {
    cat: 'bot', icon: '🎭', title: 'مظهر البوت',
    desc: 'غيّر اسم البوت وصورته وغلافه في سيرفرك بس.',
    note: 'التغيير بيخص السيرفر ده بس. ديسكورد بيحدّد عدد مرات تغيير الصورة.',
    fields: [],
    actions: [{
      key: 'apply_appearance', label: 'تطبيق المظهر',
      fields: [
        { key: 'nick', type: 'text', max: 32, label: 'اسم البوت في السيرفر' },
        { key: 'avatar', type: 'image', label: 'صورة البوت (PNG/JPG/GIF حتى 1MB)' },
        { key: 'banner', type: 'image', label: 'غلاف البوت (اختياري)' },
      ],
    }],
  },

  // ===== الإنجازات والتقارير وصفحات الدعوة =====
  achievements: {
    cat: 'fun', icon: '🏅', title: 'الشارات والملخص', extra: 'badges',
    desc: 'شارات تلقائية لكل عضو لما يوصل لمستوى، يجمع عملات، يكسب في الألعاب، يجيب أصحابه أو يكمل محطة عضوية، مع إعلان وكارت صورة، وملخص سنة Wrapped لكل عضو. الأعضاء يشوفوا شاراتهم بأمر /badges وملخصهم من /activity wrapped.',
    note: 'مفتاح تشغيل الخدمة فوق بيتحكم في الشارات كلها. التوجلز اللي تحت بتتحكم في الإعلان والاحتفالات والملخص لوحدهم، وبتتسجل في service_config (خدمة achievements) والبوت بيقراها.',
    commands: ['/badges'],
    fields: [
      { key: 'announce_enabled', type: 'bool', def: true, label: 'إعلان الشارات الجديدة', hint: 'لو مقفول الشارات بتتسجل في صمت من غير أي إعلان.' },
      { key: 'announce_channel', type: CH, label: 'روم إعلان الشارات', hint: 'فاضي = الشارات بتتسجل من غير إعلان.' },
      { key: 'card_enabled', type: 'bool', def: true, label: 'كارت صورة مع الإعلان', hint: 'كارت إنجاز بصورة العضو بيتبعت مع إعلان الشارة (حد أقصى 5 كروت في المسحة الواحدة).' },
      { key: 'membership_enabled', type: 'bool', def: true, label: 'احتفالات محطات العضوية 🎉', hint: 'احتفال خاص لما عضو يكمل 3 شهور / 6 شهور / سنة في السيرفر.' },
      { key: 'membership_channel', type: CH, label: 'روم احتفالات العضوية', hint: 'فاضي = الاحتفال بيظهر في روم إعلان الشارات نفسه.' },
      { key: 'wrapped_enabled', type: 'bool', def: true, label: 'ملخص السنة Wrapped 🎁', hint: 'تجميع رسائل وصوت وانتصارات كل عضو طول السنة، وبيعرضها بأمر /activity wrapped.' },
    ],
  },
  weeklyreport: {
    cat: 'server', icon: '📊', title: 'التقرير الأسبوعي',
    desc: 'تقرير تلقائي كل أسبوع: أعضاء جدد وسابوا، الرسايل ودقايق الصوت (بمقارنة بالأسبوع اللي قبله)، التحذيرات، أنشط الرومات والأعضاء وأعلى المستويات، وأكتر الأوامر استخدامًا. بيتبعت في روم أو في خاص صاحب السيرفر، وأمر /weeklyreport للمعاينة الفورية.',
    commands: ['/weeklyreport'],
    fields: [
      { key: 'channel', type: CH, label: 'روم التقرير', hint: 'فاضي = بيتبعت في الخاص لصاحب السيرفر.' },
      { key: 'day', type: 'select', def: '5', label: 'يوم الإرسال', options: [['0', 'الأحد'], ['1', 'الاتنين'], ['2', 'التلات'], ['3', 'الأربع'], ['4', 'الخميس'], ['5', 'الجمعة'], ['6', 'السبت']] },
      { key: 'hour', type: 'select', def: '18', label: 'ساعة الإرسال (بتوقيت مصر)', options: [['8', '8 الصبح'], ['12', '12 الظهر'], ['16', '4 العصر'], ['18', '6 المغرب'], ['20', '8 بالليل'], ['22', '10 بالليل']] },
    ],
  },
  invitepage: {
    cat: 'server', icon: '🔗', title: 'صفحة الدعوة العامة',
    desc: 'صفحة ويب عامة لسيرفرك بتصميمك: عنوان ووصف ولون، وزر انضمام واحد تشاركه في أي مكان.',
    fields: [
      { key: 'invite_url', type: 'text', max: 120, def: '', label: 'رابط دعوة السيرفر', hint: 'دعوة ديسكورد لا تنتهي (https://discord.gg/...). الصفحة مش بتظهر من غيرها.' },
      { key: 'headline', type: 'text', max: 60, def: '', label: 'عنوان الصفحة', hint: 'فاضي = اسم السيرفر.' },
      { key: 'sub', type: 'textarea', max: 200, def: '', label: 'وصف قصير تحت العنوان' },
      { key: 'accent', type: 'color', def: '#7c5cff', label: 'اللون المميز' },
      { key: 'style', type: 'select', def: 'space', label: 'الستايل', options: [['space', 'فضائي'], ['clean', 'هادي']] },
      { key: 'show_members', type: 'bool', def: true, label: 'إظهار عدد الأعضاء' },
      { key: 'show_stats', type: 'bool', def: false, label: 'إظهار إحصائيات السيرفر (الأعضاء والمتفاعلين مع البوت)' },
      { key: 'show_leaderboard', type: 'bool', def: false, label: 'إظهار أفضل 10 أعضاء بالمستويات' },
    ],
  },
};
// ============================================================
const COLOR_F = (key, label, def = '#8b43f9') => ({ key, type: 'color', def, label });
const VM = [['user', 'منشن'], ['userName', 'الاسم'], ['serverName', 'السيرفر']];

const LOG_GROUPS = [
  ['👤 سجلات العضو', [['member_join', 'دخول عضو'], ['member_leave', 'خروج عضو'], ['roles_update', 'تعديل رتب العضو'], ['nickname', 'تغيير الاسم المستعار'], ['timeout', 'تايم أوت'], ['bans', 'حظر عضو'], ['unban', 'فك حظر'], ['kick', 'طرد عضو']]],
  ['🎭 سجلات الرتب', [['role_create', 'إنشاء رتبة'], ['role_update', 'تعديل رتبة'], ['role_delete', 'حذف رتبة']]],
  ['📺 سجلات الرومات', [['channel_create', 'إنشاء روم'], ['channel_update', 'تعديل روم'], ['channel_delete', 'حذف روم']]],
  ['💬 سجلات الرسائل', [['message_delete', 'حذف رسالة'], ['message_edit', 'تعديل رسالة']]],
  ['🎙️ سجلات الصوت', [['voice_join', 'دخول روم صوتي'], ['voice_leave', 'خروج من روم صوتي'], ['voice_move', 'انتقال بين الرومات'], ['voice_mute', 'كتم/ديفن إداري']]],
  ['😀 التعبيرات', [['emoji_create', 'إنشاء إيموجي'], ['emoji_delete', 'حذف إيموجي']]],
  ['⚙️ السيرفر والحماية', [['guild_update', 'تغيير إعدادات السيرفر'], ['moderation', 'إجراءات الإدارة والحماية']]],
];

// ===== خدمات جديدة (كلها مقفولة افتراضيًا لحد ما تتفعّل من هنا) =====
SVC.verify = {
  cat: 'security', icon: '✅', title: 'بوابة التحقق',
  desc: 'العضو لازم يدوس زرار (أو يحل سؤال حسابي سريع) عشان ياخد رتبة «متحقق». مقفولة افتراضيًا.',
  note: 'الخدمة مقفولة لحد ما تفعّلها. البوت محتاج Manage Roles، ورتبة المتحقق لازم تكون أقل من رتبة البوت وتكون رتبة عادية (من غير صلاحيات إدارية). الأعضاء الحاليين مبيتأثروش. اقفل الخيار «تفعيل» وهتتشال اللوحة تلقائيًا. الرتب اللي اتدّت قبل كده بتفضل زي ما هي.',
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل بوابة التحقق' },
    { key: 'channel', type: CH, label: 'روم لوحة التحقق (بتتنشر فيه اللوحة)' },
    { key: 'verified_role', type: RL, label: 'رتبة المتحقق (بتتدّي بعد التحقق)' },
    { key: 'unverified_role', type: RL, label: 'رتبة «غير متحقق» (اختياري: بتتدّي للعضو الجديد وتتشال بعد التحقق)' },
    { key: 'verify_mode', type: 'select', def: 'button', label: 'وضع التحقق (كابتشا)', options: [['button', 'زرار (افتراضي)'], ['math', 'أسئلة حسابية']] },
    { key: 'min_account_days', type: 'number', min: 0, max: 365, def: 0, label: 'أقل عمر للحساب بالأيام (0 = بدون شرط)' },
    { key: 'title', type: 'text', max: 200, def: 'التحقق من العضوية', label: 'عنوان اللوحة' },
    { key: 'text', type: 'textarea', max: 1500, def: 'اضغط على الزرار تحت عشان تتحقق وتدخل السيرفر.', label: 'نص اللوحة' },
    { key: 'button_label', type: 'text', max: 70, def: 'تحقق', label: 'نص الزرار' },
    { key: 'success_msg', type: 'text', max: 500, def: 'تم التحقق ✅ أهلاً بيك!', label: 'رسالة النجاح' },
    { key: 'log_channel', type: CH, label: 'روم السجل (اختياري)' },
  ],
};

SVC.starboard = {
  cat: 'fun', icon: '⭐', title: 'ستاربورد',
  desc: 'الرسائل اللي بتاخد عدد معين من ⭐ بتتنشر في روم قاعة المشاهير. مقفولة افتراضيًا.',
  note: 'الخدمة مقفولة لحد ما تفعّلها. أمان: بتشتغل بس على الشانالات اللي تختارها في «الشانالات المسموحة»، وكل شانل منهم لازم يكون عام (@everyone بيشوفه) وغير NSFW، وروم قاعة المشاهير لازم يكون عام كمان، وإلا البوت بيوقف وبيبلّغ مالك السيرفر. الرومات الخاصة وروم الإدارة مبتتنشرش أبدًا. البوت بيفحص كل ~90 ثانية، فالرسالة بتظهر بعد دقيقة تقريبًا. لإلغاء كل المنشورات: فعّل «مسح منشورات الستاربورد» واحفظ.',
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل الستاربورد' },
    { key: 'channel', type: CH, label: 'روم قاعة المشاهير (لازم يكون عام)' },
    { key: 'source_channels', type: 'channels', label: 'الشانالات المسموحة (المصدر): لو فاضية مفيش حاجة هتتنشر', hint: 'اختار الشانالات العامة اللي عايز رسايلها تدخل القاعة.' },
    { key: 'emoji', type: 'text', max: 40, def: '⭐', label: 'الإيموجي' },
    { key: 'threshold', type: 'number', min: 1, max: 50, def: 3, label: 'عدد الريأكشن المطلوب' },
    { key: 'allow_self', type: 'bool', def: false, label: 'احسب ريأكشن صاحب الرسالة نفسه' },
    { key: 'allow_bots', type: 'bool', def: false, label: 'اسمح برسائل البوتات' },
    { key: 'purge', type: 'bool', def: false, label: 'مسح كل منشورات الستاربورد (تراجع): بيتنفذ مرة واحدة وبعدها الخيار بيتقفل' },
  ],
};

SVC.suggestions = {
  cat: 'messages', icon: '💡', title: 'الاقتراحات',
  desc: 'الأعضاء بيبعتوا /suggest، والاقتراح بينزل في روم مخصوص بتصويت 👍👎 وقبول/رفض من الإدارة. مقفولة افتراضيًا.',
  note: 'الخدمة مقفولة لحد ما تفعّلها. البوت محتاج يشوف ويبعت في روم الاقتراحات. القبول والرفض لأصحاب صلاحية Manage Server أو الرتب اللي تحددها.',
  commands: ['/suggest'],
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل نظام الاقتراحات' },
    { key: 'channel', type: CH, label: 'روم الاقتراحات' },
    { key: 'staff_roles', type: 'roles', label: 'رتب الإدارة (تقبل وترفض الاقتراحات)' },
    { key: 'anonymous', type: 'bool', def: false, label: 'إخفاء اسم صاحب الاقتراح' },
    { key: 'dm_author', type: 'bool', def: false, label: 'إبلاغ صاحب الاقتراح في الخاص عند القبول أو الرفض' },
  ],
};

SVC.polls = {
  cat: 'messages', icon: '📊', title: 'التصويتات',
  desc: 'أمر /poll بأزرار حتى 5 اختيارات ومدة محددة، والنتيجة بتتحدث لايف وبتتقفل لوحدها. مقفولة افتراضيًا.',
  note: 'الخدمة مقفولة لحد ما تفعّلها. إنشاء التصويت لأصحاب صلاحية Manage Messages أو الرتب اللي تحددها. التصويت بيتنشر في نفس الروم اللي اتكتب فيه الأمر.',
  commands: ['/poll'],
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل التصويتات' },
    { key: 'creator_roles', type: 'roles', label: 'رتب مسموح لها تعمل تصويت' },
    { key: 'default_minutes', type: 'number', min: 1, max: 10080, def: 60, label: 'المدة الافتراضية (دقائق)' },
  ],
};

SVC.birthdays = {
  cat: 'messages', icon: '🎂', title: 'أعياد الميلاد',
  desc: 'الأعضاء بيسجلوا عيد ميلادهم بأمر /birthday، والبوت بيهنّي في يومهم وبيدّي رتبة اليوم. مقفولة افتراضيًا.',
  note: 'الخدمة مقفولة لحد ما تفعّلها. البوت محتاج يبعت في روم التهنئة، ولو حددت رتبة لازم تكون أقل من رتبة البوت وعادية (من غير صلاحيات إدارية). لو قفلت الخدمة البوت بيشيل رتب الميلاد المتبقية ويبطل يهنّي. المتغيرات في الرسالة: {user} {server}.',
  commands: ['/birthday set', '/birthday remove'],
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل أعياد الميلاد' },
    { key: 'channel', type: CH, label: 'روم التهنئة' },
    { key: 'message', type: 'textarea', max: 1500, def: '🎂 كل سنة وانت طيب {user}!', label: 'رسالة التهنئة' },
    { key: 'role', type: RL, label: 'رتبة يوم الميلاد (اختياري، بتتشال تاني يوم)' },
    { key: 'hour', type: 'number', min: 0, max: 23, def: 9, label: 'ساعة التهنئة (بتوقيت المنطقة الزمنية تحت)' },
    { key: 'timezone', type: 'text', max: 60, def: 'Africa/Cairo', label: 'المنطقة الزمنية (مثال: Africa/Cairo)' },
  ],
};

SVC.invitetracker = {
  cat: 'server', icon: '📨', title: 'تتبع الدعوات',
  desc: 'مين جاب كام عضو للسيرفر، أوامر /invites و /invite-leaderboard، ورتب مكافأة على عدد الدعوات. مقفولة افتراضيًا.',
  note: 'الخدمة مقفولة لحد ما تفعّلها، ومستقلة عن الترحيب. البوت محتاج صلاحية Manage Server عشان يقرا الدعوات، وبيبدأ يعد من وقت التفعيل (الأعضاء اللي دخلوا قبل كده مش بتتحسب). رتب المكافآت لازم تكون أقل من رتبة البوت وعادية (من غير صلاحيات إدارية).',
  commands: ['/invites', '/invite-leaderboard'],
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل تتبع الدعوات' },
    { key: 'log_channel', type: CH, label: 'روم السجل (اختياري: مين دخل بدعوة مين)' },
    {
      key: 'rewards', type: 'list', max: 10, label: 'مكافآت الدعوات', addLabel: 'إضافة مكافأة', itemTitle: 'invites',
      item: [
        hidden,
        { key: 'invites', type: 'number', min: 1, max: 10000, def: 5, label: 'عدد الدعوات (اللي لسه في السيرفر)' },
        { key: 'role', type: RL, label: 'الرتبة', safe: true, hint: 'الرتب اللي فيها صلاحيات إدارية أو أعلى من رتبة البوت مقفولة ومينفعش تتختار.' },
      ],
    },
  ],
};

SVC.afk = {
  cat: 'messages', icon: '💤', title: 'AFK',
  desc: 'العضو بيكتب /afk وأي حد يعمل له منشن البوت يرد إنه ماشي، والحالة بتتشال لما يكتب. مقفولة افتراضيًا.',
  note: 'الخدمة مقفولة لحد ما تفعّلها. الردود من غير منشن وبتتمسح لوحدها. لو قفلت الخدمة البوت بيبطل يرد فورًا.',
  commands: ['/afk'],
  fields: [{ key: 'enabled', type: 'bool', def: false, label: 'تفعيل AFK' }],
};
SVC.reminders = {
  cat: 'messages', icon: '⏰', title: 'التذكيرات',
  desc: 'أمر /remind بيفكر العضو بعد مدة، في الخاص أو في نفس الروم لو الخاص مقفول. مقفولة افتراضيًا.',
  note: 'الخدمة مقفولة لحد ما تفعّلها. الحد الأقصى 10 تذكيرات لكل عضو ولمدة 30 يوم. لو قفلت الخدمة التذكيرات المعلقة بتتلغي من غير إرسال.',
  commands: ['/remind add', '/remind list', '/remind cancel'],
  fields: [{ key: 'enabled', type: 'bool', def: false, label: 'تفعيل التذكيرات' }],
};
SVC.sticky = {
  cat: 'messages', icon: '📌', title: 'الرسائل الثابتة',
  desc: 'رسالة بتفضل تحت آخر شات في الروم: الإدارة تثبتها بـ /sticky set والبوت يعيد نشرها. مقفولة افتراضيًا.',
  note: 'الخدمة مقفولة لحد ما تفعّلها. الأمر لأصحاب صلاحية Manage Messages بس. البوت بيعيد النشر بعد حوالي 6 ثواني من آخر رسالة. لو قفلت الخدمة البوت بيبطل يعيد النشر والرسالة الأخيرة بتفضل زي ما هي، وتقدر تشيلها بـ /sticky remove (بعد ما تفعّل الخدمة).',
  commands: ['/sticky set', '/sticky remove'],
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل الرسائل الثابتة' },
    { key: 'max_channels', type: 'number', min: 1, max: 50, def: 10, label: 'أقصى عدد رومات فيها رسالة ثابتة' },
  ],
};

SVC.youtubealerts = {
  cat: 'auto', icon: '📺', title: 'تنبيهات يوتيوب',
  desc: 'فيديو جديد على قناة يوتيوب بيتنشر تلقائيًا في روم. مقفولة افتراضيًا.',
  note: 'الخدمة مقفولة لحد ما تفعّلها. حط لينك القناة (youtube.com/@اسم أو youtube.com/channel/UC...) أو الـ ID. البوت بيفحص كل 10 دقايق، ومن أول مرة بيسجل الفيديوهات القديمة من غير ما ينشرها وبينشر الجديد بس. تيك توك مش متاح لسه. المتغيرات في الرسالة: {channel} {title} {url}. حتى 10 قنوات.',
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل تنبيهات يوتيوب' },
    {
      key: 'channels', type: 'list', max: 10, label: 'القنوات', addLabel: 'إضافة قناة', itemTitle: 'name',
      item: [
        hidden,
        { key: 'name', type: 'text', max: 60, label: 'اسم القناة (للعرض)' },
        { key: 'channel', type: 'text', max: 200, label: 'لينك القناة أو الـ ID' },
        { key: 'post_channel', type: CH, label: 'روم النشر' },
        { key: 'role', type: RL, label: 'رتبة تتمنشن (اختياري)' },
        { key: 'message', type: 'textarea', max: 1800, def: '📺 **{channel}** نزّل فيديو جديد!\n{title}\n{url}', label: 'نص الرسالة' },
      ],
    },
  ],
};

SVC.platformalerts = {
  cat: 'auto', icon: '🔔', title: 'تنبيهات المنصات (كيك / ريديت / ستيم / بودكاست)',
  desc: 'لايف كيك، منشورات ريديت، أخبار ألعاب ستيم، وحلقات بودكاست بتتنشر تلقائيًا في روم. مقفولة افتراضيًا.',
  note: 'الخدمة مقفولة لحد ما تفعّلها. كل منصة حتى 10 مصادر، ومن أول مرة البوت بيسجل القديم من غير ما ينشره وبينشر الجديد بس (من غير تكرار). فترات الفحص: كيك كل 5 دقايق، ريديت كل 15، ستيم كل 30، بودكاست كل 30. منشن الرتبة بيظهر في سطر لوحده فوق الرسالة. المتغيرات في الرسالة: {channel} {title} {url} {author} {game} {viewers} {duration}. تنبيه صريح: كيك وريديت ممكن يحجبوا طلبات البوت من شبكته (مفيش API رسمي مجاني من غير مفاتيح) — لو حصل البوت هيبلّغ مالك السيرفر بعد 5 محاولات فاشلة. ستيم والبودكاست خلاصات رسمية مستقرة.',
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل تنبيهات المنصات' },
    {
      key: 'kick', type: 'list', max: 10, label: '🟢 قنوات كيك (تنبيه لايف)', addLabel: 'إضافة قناة كيك', itemTitle: 'name',
      item: [
        hidden,
        { key: 'name', type: 'text', max: 60, label: 'اسم القناة (للعرض)' },
        { key: 'target', type: 'text', max: 200, label: 'لينك القناة (kick.com/الاسم) أو الاسم بس' },
        { key: 'post_channel', type: CH, label: 'روم النشر' },
        { key: 'role', type: RL, label: 'رتبة تتمنشن (اختياري)' },
        { key: 'message', type: 'textarea', max: 1800, def: '🟢 **{channel}** بقى لايف على كيك دلوقتي!\n{title}\n{url}', label: 'نص الرسالة' },
        { key: 'enabled', type: 'bool', def: true, label: 'مفعّلة' },
      ],
    },
    {
      key: 'reddit', type: 'list', max: 10, label: '🟠 مصادر ريديت (منشورات جديدة)', addLabel: 'إضافة مصدر ريديت', itemTitle: 'name',
      item: [
        hidden,
        { key: 'name', type: 'text', max: 60, label: 'اسم المصدر (للعرض)' },
        { key: 'target', type: 'text', max: 200, label: 'r/اسم_السابريديت أو u/اسم_المستخدم أو اللينك' },
        { key: 'post_channel', type: CH, label: 'روم النشر' },
        { key: 'role', type: RL, label: 'رتبة تتمنشن (اختياري)' },
        { key: 'keywords', type: 'text', max: 300, label: 'فلتر كلمات مفتاحية (بفواصل — فاضي = انشر الكل)' },
        { key: 'message', type: 'textarea', max: 1800, def: '🟠 منشور جديد في **{channel}** على ريديت:\n**{title}**\n{url}', label: 'نص الرسالة' },
        { key: 'enabled', type: 'bool', def: true, label: 'مفعّلة' },
      ],
    },
    {
      key: 'steam', type: 'list', max: 10, label: '🎮 ألعاب ستيم (أخبار وتحديثات)', addLabel: 'إضافة لعبة ستيم', itemTitle: 'name',
      item: [
        hidden,
        { key: 'name', type: 'text', max: 60, label: 'اسم اللعبة (للعرض — فاضي = البوت بيجيبه من ستيم)' },
        { key: 'target', type: 'text', max: 200, label: 'رقم اللعبة (App ID) أو لينك صفحتها على ستيم' },
        { key: 'post_channel', type: CH, label: 'روم النشر' },
        { key: 'role', type: RL, label: 'رتبة تتمنشن (اختياري)' },
        { key: 'keywords', type: 'text', max: 300, label: 'فلتر كلمات مفتاحية (بفواصل — فاضي = انشر الكل)' },
        { key: 'message', type: 'textarea', max: 1800, def: '🎮 أخبار جديدة عن **{channel}** على ستيم:\n**{title}**\n{url}', label: 'نص الرسالة' },
        { key: 'enabled', type: 'bool', def: true, label: 'مفعّلة' },
      ],
    },
    {
      key: 'podcast', type: 'list', max: 10, label: '🎙️ بودكاست (حلقات جديدة)', addLabel: 'إضافة بودكاست', itemTitle: 'name',
      item: [
        hidden,
        { key: 'name', type: 'text', max: 60, label: 'اسم البودكاست (للعرض — فاضي = اسم الخلاصة)' },
        { key: 'target', type: 'text', max: 500, label: 'رابط خلاصة RSS البودكاست' },
        { key: 'post_channel', type: CH, label: 'روم النشر' },
        { key: 'role', type: RL, label: 'رتبة تتمنشن (اختياري)' },
        { key: 'keywords', type: 'text', max: 300, label: 'فلتر كلمات مفتاحية (بفواصل — فاضي = انشر الكل)' },
        { key: 'message', type: 'textarea', max: 1800, def: '🎙️ حلقة جديدة من **{channel}**:\n**{title}**\n{url}', label: 'نص الرسالة' },
        { key: 'enabled', type: 'bool', def: true, label: 'مفعّلة' },
      ],
    },
  ],
};

SVC.memes = {
  cat: 'auto', icon: '😂', title: 'ميمز مضحكة',
  desc: 'ميم مضحك بينزل لوحده في روم الميمز بالمواعيد اللي تحددها. مقفولة افتراضيًا.',
  note: 'الخدمة مقفولة لحد ما تفعّلها. اختار روم الميمز، والبوت محتاج View وSend وEmbed Links فيه. وضع «مواعيد ثابتة»: اكتب الساعات بصيغة 24 ساعة مفصولة بفاصلة (مثال: 12:00, 20:30) بتوقيت المنطقة الزمنية. وضع «كل فترة»: ميم كل عدد دقايق (من 30). فيه 3 مصادر تقدر تشغّلهم مع بعض: ريديت (بنرفض أي ميم +18 أو سبويلر)، قنوات تليجرام عامة (البوت بيقراها من المعاينة العامة من غير حساب تليجرام، وبينشر منها الصور بس)، وروم ميمز يدوي: أي صورة تحطها فيه البوت ياخدها وينشرها في ميعادها (هيعمل ✅ عليها لما يستلمها). الميم مبيتكررش في نفس السيرفر، ولو كل الجديد خلص بيمسح سجل القديم ويحاول من الأول. لو مصدر فصل بيحاول مرتين قبل ما يبلّغك. الميمز من مصادر خارجية فمفيش ضمان 100% على المحتوى، فاختار مصادر تثق فيها. لو قفلت الخدمة بتبطل فورًا.',
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل الميمز' },
    { key: 'channel', type: CH, label: 'روم الميمز' },
    { key: 'mode', type: 'select', def: 'times', label: 'طريقة النشر', options: [['times', 'مواعيد ثابتة كل يوم'], ['interval', 'كل فترة']] },
    { key: 'times', type: 'text', max: 100, def: '12:00, 20:00', label: 'المواعيد (24 ساعة، مفصولة بفاصلة)' },
    { key: 'interval_minutes', type: 'number', min: 30, max: 10080, def: 240, label: 'كل كام دقيقة (لوضع كل فترة)' },
    { key: 'timezone', type: 'text', max: 60, def: 'Africa/Cairo', label: 'المنطقة الزمنية (مثال: Africa/Cairo)' },
    { key: 'use_reddit', type: 'bool', def: true, label: 'مصدر ريديت' },
    { key: 'subreddits', type: 'text', max: 300, def: 'egyptian_memes, ArabMemes, arabmemes, Arabs, arabfunny, memes, wholesomememes, dankmemes, me_irl, funny', label: 'مصادر الميمز (سابريديت مفصولة بفاصلة)' },
    { key: 'use_telegram', type: 'bool', def: false, label: 'مصدر تليجرام (قنوات عامة)' },
    { key: 'tg_channels', type: 'text', max: 300, def: 'errzzl, INFINTLES, absaaaa1, bestmemes', label: 'قنوات تليجرام (أسماء القنوات مفصولة بفاصلة، من غير @)' },
    { key: 'repost_channel', type: CH, label: 'روم الميمز اليدوي (حط صور فيه والبوت ينشرها)' },
    { key: 'mention_role', type: RL, label: 'رتبة تتمنشن (اختياري)' },
  ],
};

SVC.aichat = {
  cat: 'auto', icon: '🤖', title: 'شات AI',
  desc: 'البوت بيرد على الأعضاء في روم محدد زي ChatGPT: بيجاوب أسئلتهم وبيتكلم معاهم. مقفولة افتراضيًا.',
  note: 'الخدمة مقفولة لحد ما تفعّلها. مفتاح الـ API مش بيتحط هنا ولا بيتخزن في الداشبورد: بيتحط على سيرفر البوت كمتغير بيئة اسمه AI_API_KEY (وبعدين ريستارت للبوت). الإعدادات الافتراضية بتشتغل مع Gemini (فيه خطة مجانية من Google AI Studio)، ولو عايز مزود تاني متوافق مع OpenAI غيّر لينك الـ API واسم الموديل. اسم الموديل بيتغير مع الوقت، فلو الشات مردش راجع الاسم عند المزود. البوت بيرد بس في الروم المحدد، وبيتجاهل أي رسالة بتبدأ بـ //. فيه حد لكل عضو (فاصل بين الرسايل وحد في الساعة) وحد يومي للسيرفر. الرسائل بتتبعت للمزود الخارجي عشان يرد عليها، فنبّه الأعضاء متكتبش بيانات خاصة. لو قفلت الخدمة بتبطل فورًا.',
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل شات AI' },
    { key: 'channel', type: CH, label: 'روم الشات' },
    { key: 'base_url', type: 'text', max: 200, def: 'https://generativelanguage.googleapis.com/v1beta/openai', label: 'لينك الـ API (متوافق مع OpenAI، لازم https)' },
    { key: 'model', type: 'text', max: 100, def: 'gemini-4-hydrogen', label: 'اسم الموديل' },
    { key: 'system_prompt', type: 'textarea', max: 1500, label: 'تعليمات إضافية للشات (شخصيته، قواعد السيرفر... اختياري)' },
    { key: 'memory_messages', type: 'number', min: 0, max: 20, def: 8, label: 'عدد الرسايل اللي يفتكرها في الروم' },
    { key: 'cooldown_seconds', type: 'number', min: 3, max: 300, def: 10, label: 'الفاصل بين رسايل نفس العضو (ثواني)' },
    { key: 'max_per_hour', type: 'number', min: 1, max: 200, def: 20, label: 'أقصى رسايل للعضو في الساعة' },
  ],
};

export { LOG_GROUPS };

SVC.logs = {
  cat: 'server', icon: '📜', title: 'السجلات',
  desc: 'سجل لكل حدث: روم ولون وتفعيل مستقل، مع جدول بكل الأحداث.',
  extra: 'eventlog',
  fields: [
    { key: 'log_channel', type: CH, store: 'settings', label: 'الروم الافتراضي للسجلات', hint: 'بيتستخدم لأي حدث ما حددتلوش روم.' },
    { key: 'events', type: 'logevents', groups: LOG_GROUPS, label: 'أحداث السجلات' },
  ],
};

SVC.roomlock = {
  cat: 'server', icon: '🔒', title: 'قفل الرومات والشانالات',
  desc: 'اقفل رومات صوتية وشانالات كتابية: الصوتي أي حد يدخله يتفصل، والكتابي بيتخفي عن الكل، وفي الحالتين بيوصل لمالك السيرفر طلب دخول (في الخاص) يوافق عليه أو يرفضه.',
  note: 'البوت محتاج صلاحيات Move Members و Manage Channels. الشانالات الكتابية بتتخفي ولوحة طلب الدخول بتتنشر في روم الطلبات (لازم تحدده). لو الخاص عند المالك مقفول بيتبعت الطلب في روم الطلبات. المالك وأصحاب الرتب المستثناة بيدخلوا عادي.',
  commands: ['/request-access'],
  fields: [
    { key: 'locked_channels', type: 'vchannels', label: 'الرومات الصوتية المقفولة', hint: 'اختار الرومات اللي محدش يدخلها غير بموافقة مالك السيرفر.' },
    { key: 'locked_text_channels', type: 'channels', label: 'الشانالات الكتابية المقفولة', hint: 'بتتخفي عن الكل ومحدش يشوفها غير بعد موافقة المالك. العضو بيطلب الدخول بالأمر /request-access أو من لوحة الطلبات (لو حددت روم الطلبات تحت).' },
    { key: 'allow_minutes', type: 'number', min: 5, max: 1440, def: 60, label: 'مدة السماح بعد الموافقة (دقائق)' },
    { key: 'request_channel', type: CH, label: 'روم طلبات الدخول (بتتنشر فيه لوحة الطلب للشانالات المقفولة، وبيستقبل الطلبات لو خاص المالك مقفول)' },
    { key: 'bypass_roles', type: 'roles', label: 'رتب مستثناة (بتدخل من غير موافقة)' },
    { key: 'notify_user', type: 'bool', def: true, label: 'إبلاغ العضو في الخاص إن طلبه اتبعت' },
  ],
};
SVC.tempvoice = {
  cat: 'server', icon: '🎙️', title: 'الرومات المؤقتة',
  desc: 'مراكز: العضو يدخل روم الإنشاء فيتعمل له روم خاص بلوحة تحكم، ويتحذف لما الكل يخرج.',
  commands: ['/tempchannel'],
  fields: [{
    key: 'hubs', type: 'list', max: 5, label: 'المراكز', addLabel: 'إنشاء مركز', itemTitle: 'name',
    item: [
      hidden,
      { key: 'name', type: 'text', max: 60, label: 'اسم المركز' },
      { key: 'channel', type: VC, label: 'روم الإنشاء (اللي بيدخله العضو)' },
      { key: 'category', type: CAT, label: 'الكاتيجوري (فاضي = نفس كاتيجوري روم الإنشاء)' },
      { key: 'name_template', type: 'text', max: 60, def: '🔊 {user}', label: 'اسم الروم', hint: 'المتغيرات: {user} {userName} {userId}' },
      { key: 'user_limit', type: 'number', min: 0, max: 99, def: 0, label: 'حد الأعضاء (0 = بدون حد)' },
      { key: 'delete_delay', type: 'number', min: 0, max: 600, def: 10, label: 'حذف الروم بعد الفراغ بـ (ثانية)' },
      { key: 'send_panel', type: 'bool', def: true, label: 'إرسال لوحة التحكم عند الإنشاء' },
    ],
  }],
};

SVC.tickets = {
  cat: 'server', icon: '🎫', title: 'التذاكر',
  desc: 'لوحات متعددة بأسباب، رومات تذاكر مفتوحة ومغلقة، استلام، صلاحيات، سجلات ونص الحوار.',
  commands: ['/ticket', '/ticketpanel'],
  fields: [
    { key: 'log_channel', type: CH, label: 'روم سجلات التذاكر' },
    COLOR_F('log_color', 'لون أمبد السجلات'),
    { key: 'transcript_channel', type: CH, label: 'روم نص حوار التذاكر (Transcript)' },
    {
      key: 'panels', type: 'list', max: 5, label: 'لوحات التذاكر', addLabel: 'إنشاء لوحة', itemTitle: 'name',
      item: [
        hidden,
        { key: 'name', type: 'text', max: 60, label: 'اسم اللوحة' },
        msg('message', 'رسالة اللوحة (اللي فيها زر الفتح)', [['serverName', 'السيرفر']]),
        { key: 'style', type: 'select', def: 'buttons', label: 'طريقة الفتح', options: [['buttons', 'أزرار'], ['menu', 'قائمة أسباب']] },
        { key: 'button_label', type: 'text', max: 40, def: 'فتح تذكرة', label: 'نص الزر (لو مفيش أسباب)' },
        { key: 'reasons', type: 'list', max: 10, label: 'الأسباب (اختياري)', addLabel: 'إضافة سبب', itemTitle: 'label', item: [{ key: 'label', type: 'text', max: 80, label: 'السبب' }, { key: 'description', type: 'text', max: 100, label: 'وصف قصير' }] },
        { key: 'open_category', type: CAT, label: 'كاتيجوري التذاكر المفتوحة' },
        { key: 'closed_category', type: CAT, label: 'كاتيجوري التذاكر المغلقة' },
        { key: 'name_template', type: 'text', max: 60, def: '{userName}-{count}', label: 'اسم روم التذكرة', hint: 'المتغيرات: {userName} {count}' },
        { key: 'limit_per_user', type: 'number', min: 1, max: 10, def: 1, label: 'حد التذاكر لكل عضو' },
        { key: 'claim', type: 'bool', def: false, label: 'تفعيل استلام التذكرة (Claim)' },
        { key: 'staff_roles', type: 'roles', label: 'رتب فريق الدعم' },
        { key: 'blocked_roles', type: 'roles', label: 'رتب ممنوعة من فتح تذاكر' },
        msg('open_msg', 'رسالة فتح التذكرة', [['user', 'منشن'], ['userName', 'الاسم'], ['serverName', 'السيرفر'], ['count', 'رقم التذكرة'], ['reason', 'السبب']]),
      ],
      itemAction: { key: 'post_panel', label: 'إرسال اللوحة' },
    },
  ],
};

SVC.applications = {
  cat: 'auto', icon: '📋', title: 'التقديمات',
  desc: 'تقديمات متعددة (حتى 5) بأسئلة، قبول ورفض بزر مع رتب ورسائل خاصة ونقاط للإدارة.',
  commands: ['/applications'],
  fields: [{
    key: 'apps', type: 'list', max: 5, label: 'التقديمات', addLabel: 'إنشاء تقديم', itemTitle: 'name',
    item: [
      hidden,
      { key: 'name', type: 'text', max: 45, label: 'اسم التقديم' },
      { key: 'enabled', type: 'bool', def: true, label: 'مفعّل' },
      { key: 'review_channel', type: CH, label: 'روم مراجعة الطلبات' },
      { key: 'accept_role', type: RL, label: 'رتبة عند القبول' },
      { key: 'reject_role', type: RL, label: 'رتبة عند الرفض' },
      { key: 'questions', type: 'list', max: 5, label: 'الأسئلة (حتى 5)', addLabel: 'إضافة سؤال', itemTitle: 'q', item: [{ key: 'q', type: 'text', max: 45, label: 'السؤال (حتى 45 حرف)' }] },
      msg('accept_dm', 'رسالة خاصة عند القبول', [['user', 'منشن'], ['userName', 'الاسم'], ['serverName', 'السيرفر'], ['applicationName', 'اسم التقديم']]),
      msg('reject_dm', 'رسالة خاصة عند الرفض', [['user', 'منشن'], ['userName', 'الاسم'], ['serverName', 'السيرفر'], ['applicationName', 'اسم التقديم']]),
    ],
    itemAction: { key: 'post_panel', label: 'إرسال لوحة التقديم' },
  }],
};

SVC.reports = {
  cat: 'security', icon: '🚨', title: 'نظام البلاغات',
  desc: 'بلاغات عن الأعضاء أو الرسائل (/report وقائمة التطبيقات)، قبول ورفض وتجاهل بزر، سبب رفض، رتب ورسائل.',
  commands: ['/report'], extra: 'reports',
  fields: [
    { key: 'type_member', type: 'bool', def: true, label: 'السماح بالإبلاغ عن الأعضاء' },
    { key: 'type_message', type: 'bool', def: true, label: 'السماح بالإبلاغ عن الرسائل (كليك يمين ← Apps)' },
    { key: 'review_channel', type: CH, label: 'روم استلام البلاغات' },
    { key: 'status_channel', type: CH, label: 'روم حالة البلاغات (قبول/رفض)' },
    { key: 'mention_role', type: RL, label: 'منشن رتبة عند وصول بلاغ' },
    { key: 'cooldown_minutes', type: 'number', min: 0, max: 1440, def: 3, label: 'مدة الانتظار بين البلاغات (دقائق)' },
    { key: 'blocked_roles', type: 'roles', label: 'رتب ممنوعة من الإبلاغ' },
    { key: 'hide_reporter', type: 'bool', def: false, label: 'إخفاء اسم المُبلِّغ' },
    { key: 'reject_reason', type: 'bool', def: true, label: 'طلب سبب عند الرفض' },
    { key: 'accept_role', type: RL, label: 'رتبة للمُبلِّغ عند القبول' },
    { key: 'reject_role', type: RL, label: 'رتبة للمُبلِّغ عند الرفض' },
    { key: 'accept_action', type: 'select', def: 'none', label: 'عند قبول البلاغ (على المُبلَّغ عنه)', options: [['none', 'بدون إجراء'], ['warn', 'تحذير'], ['timeout', 'تايم أوت']] },
    { key: 'timeout_minutes', type: 'number', min: 1, max: 40320, def: 60, label: 'مدة التايم أوت (دقائق)' },
    { key: 'questions', type: 'list', max: 5, label: 'أسئلة نموذج البلاغ (فاضي = افتراضية)', addLabel: 'إضافة سؤال', itemTitle: 'label', item: [{ key: 'label', type: 'text', max: 45, label: 'نص السؤال' }, { key: 'placeholder', type: 'text', max: 100, label: 'النص التوضيحي' }, { key: 'min', type: 'number', min: 0, max: 1000, def: 3, label: 'أقل عدد حروف' }, { key: 'max', type: 'number', min: 1, max: 1000, def: 500, label: 'أقصى عدد حروف' }, { key: 'required', type: 'bool', def: true, label: 'مطلوب' }] },
    msg('accept_dm', 'رسالة خاصة للمبلّغ عند القبول', [...VM, ['reportId', 'رقم البلاغ'], ['reportType', 'نوع البلاغ'], ['reportStatus', 'حالة البلاغ'], ['response', 'الرد']]),
    msg('reject_dm', 'رسالة خاصة للمبلّغ عند الرفض', [...VM, ['reportId', 'رقم البلاغ'], ['reportStatus', 'حالة البلاغ'], ['response', 'السبب']]),
  ],
};

SVC.protection.commands = ['/protection restore', '/protection bots'];
SVC.protection.fields.unshift(
  { key: 'log_channel', type: CH, label: 'روم سجلات الحماية' },
  COLOR_F('log_color', 'لون أمبد سجلات الحماية', '#ff5c7a'),
);
SVC.protection.fields.push(
  { key: 'timeouts_limit', type: 'number', min: 0, max: 50, def: 0, label: 'التايم أوت اليدوي: العدد المسموح' },
  { key: 'timeouts_action', type: 'select', def: 'remove_admin', label: 'التايم أوت: الإجراء', options: ACTIONS_NUKE },
  { key: 'noadmin_roles', type: 'roles', label: 'رتب محمية من إعطائها صلاحية Administrator' },
  { key: 'noadmin_action', type: 'select', def: 'remove_admin', label: 'إجراء ضد من حاول إعطاء الصلاحية', options: ACTIONS_NUKE },
  { key: 'rejoin_limit', type: 'number', min: 0, max: 20, def: 0, label: 'مانع الدخول المتكرر: عدد مرات الدخول (0 = معطّل)', hint: 'لو العضو دخل وخرج أكتر من العدد ده خلال المدة بيتحظر.' },
  { key: 'rejoin_minutes', type: 'number', min: 1, max: 1440, def: 10, label: 'مانع الدخول المتكرر: المدة (دقائق)' },
  { key: 'nm_hours', type: 'number', min: 0, max: 168, def: 0, label: 'فلتر الأعضاء الجداد: المدة بالساعات (0 = معطّل)', hint: 'أول X ساعة من دخول العضو، البوت بيحذف رسايله اللي فيها روابط (وصور لو فعّلتها تحت). المشرفين (إدارة الرسائل) مستثنيين.' },
  { key: 'nm_links', type: 'bool', def: true, label: 'فلتر الأعضاء الجداد: حذف الروابط' },
  { key: 'nm_images', type: 'bool', def: false, label: 'فلتر الأعضاء الجداد: حذف الصور والفيديوهات' },
  { key: 'nm_timeout', type: 'number', min: 0, max: 1440, def: 0, label: 'فلتر الأعضاء الجداد: تايم أوت بالدقايق عند المخالفة (0 = بدون)' },
);

SVC.giveaways.fields.push(
  msg('winner_msg', 'رسالة خاصة للفائز', [['user', 'منشن'], ['userName', 'الاسم'], ['prize', 'الجائزة'], ['winners', 'الفائزين']]),
  { key: 'required_roles', type: 'roles', label: 'رتب مطلوبة للمشاركة (فاضي = الكل)' },
  { key: 'win_chances', type: 'list', max: 10, label: 'احتمالات الفوز حسب الرتبة', addLabel: 'إضافة رتبة', item: [{ key: 'role', type: RL, label: 'الرتبة' }, { key: 'percent', type: 'number', min: 10, max: 500, def: 20, label: 'وزن الفوز (10 = عادي، 20 = ضعف)' }] },
);

SVC.boosts.fields.push(
  { key: 'dm_enabled', type: 'bool', def: false, label: 'إرسال رسالة خاصة للبوستر' },
  msg('dm_msg', 'الرسالة الخاصة للبوستر', [...U, ['globalName', 'الاسم العام'], ['totalBoosts', 'إجمالي البوستات']]),
  { key: 'log_channel', type: CH, label: 'روم سجل البوستات' },
  COLOR_F('log_color', 'لون أمبد السجل'),
);
SVC.boosts.fields.find((f) => f.key === 'message').vars = [...U, ['globalName', 'الاسم العام'], ['displayName', 'الاسم المعروض'], ['totalBoosts', 'إجمالي البوستات']];

SVC.welcome.fields.push(
  { key: 'leave_image_enabled', type: 'bool', def: false, label: 'إرسال كارت المغادرة بقالب' },
  { key: 'leave_image_template', type: 'template', def: -1, label: 'قالب الكارت', hint: 'نفس معرض قوالب الترحيب. الكارت بيتبعت كرسالة صورة بعد رسالة النص العادية.' },
  { key: 'leave_image_title', type: 'text', max: 34, def: 'وداعًا', label: 'عنوان الكارت (قصير، بدون إيموجي)', hint: 'متغيرات: {userName} {serverName} {memberCount}' },
  { key: 'leave_image_subtitle', type: 'text', max: 64, def: 'نتمنى نشوفك قريب في {serverName}', label: 'النص الفرعي' },
  { key: 'leave_image_bg_file', type: 'image', def: '', label: 'ارفع خلفية خاصة (اختياري)' },
  { key: 'leave_image_avatar', type: 'bool', def: true, label: 'إظهار صورة العضو' },
  { key: 'leave_image_shape', type: 'select', def: 'circle', label: 'شكل الصورة', options: [['circle', 'دائرة'], ['square', 'مربع']] },
  { key: '_preview_leave', type: 'welcomepreview', prefix: 'leave_image_', kind: 'leave', label: 'معاينة' },
);
SVC.boosts.fields.push(
  { key: 'image_enabled', type: 'bool', def: false, label: 'إرسال كارت البوست بقالب' },
  { key: 'image_template', type: 'template', def: -1, label: 'قالب الكارت', hint: 'نفس معرض قوالب الترحيب. الكارت بيتبعت كرسالة صورة بعد رسالة النص العادية.' },
  { key: 'image_title', type: 'text', max: 34, def: 'شكرًا على البوست!', label: 'عنوان الكارت (قصير، بدون إيموجي)', hint: 'متغيرات: {userName} {serverName} {memberCount} {boostCount}' },
  { key: 'image_subtitle', type: 'text', max: 64, def: 'ساعدتنا نكبر في {serverName}', label: 'النص الفرعي' },
  { key: 'image_bg_file', type: 'image', def: '', label: 'ارفع خلفية خاصة (اختياري)' },
  { key: 'image_avatar', type: 'bool', def: true, label: 'إظهار صورة العضو' },
  { key: 'image_shape', type: 'select', def: 'circle', label: 'شكل الصورة', options: [['circle', 'دائرة'], ['square', 'مربع']] },
  { key: '_preview_boost', type: 'welcomepreview', prefix: 'image_', kind: 'boost', label: 'معاينة' },
);
SVC.levels.fields.push(
  { key: 'image_enabled', type: 'bool', def: false, label: 'إرسال كارت ترقية اللفل بقالب' },
  { key: 'image_template', type: 'template', def: -1, label: 'قالب الكارت', hint: 'نفس معرض قوالب الترحيب. الكارت بيتبعت كرسالة صورة بعد رسالة النص العادية.' },
  { key: 'image_title', type: 'text', max: 34, def: 'مستوى جديد!', label: 'عنوان الكارت (قصير، بدون إيموجي)', hint: 'متغيرات: {userName} {serverName} {memberCount} {level}' },
  { key: 'image_subtitle', type: 'text', max: 64, def: 'وصلت للفل {level}', label: 'النص الفرعي' },
  { key: 'image_bg_file', type: 'image', def: '', label: 'ارفع خلفية خاصة (اختياري)' },
  { key: 'image_avatar', type: 'bool', def: true, label: 'إظهار صورة العضو' },
  { key: 'image_shape', type: 'select', def: 'circle', label: 'شكل الصورة', options: [['circle', 'دائرة'], ['square', 'مربع']] },
  { key: '_preview_rank', type: 'welcomepreview', prefix: 'image_', kind: 'rank', label: 'معاينة' },
);

SVC.welcome.fields.push(
  { key: 'info_image_enabled', type: 'bool', def: false, label: 'أمر /userinfo يرد بكارت صورة بقالب', hint: 'لو مقفول أو حصلت مشكلة، الأمر بيرد بالأمبد العادي.' },
  { key: 'info_image_template', type: 'template', kind: 'info', def: -1, label: 'قالب كارت معلومات العضو', hint: '200 قالب مخصصة لكارت المعلومات. المدفوعة بتتفتح بالعملات.' },
  { key: 'info_image_title', type: 'text', max: 34, def: 'معلومات العضو', label: 'عنوان الكارت (قصير، بدون إيموجي)' },
  { key: 'info_image_stats', type: 'bool', def: true, label: 'إظهار المستوى والعملات' },
  { key: 'info_image_bg_file', type: 'image', def: '', label: 'ارفع خلفية خاصة (اختياري)' },
  { key: 'info_image_avatar', type: 'bool', def: true, label: 'إظهار صورة العضو' },
  { key: 'info_image_shape', type: 'select', def: 'circle', label: 'شكل الصورة', options: [['circle', 'دائرة'], ['square', 'مربع']] },
  { key: '_preview_info', type: 'welcomepreview', prefix: 'info_image_', kind: 'info', label: 'معاينة' },
);

SVC.levels.fields.push(
  { key: 'public_page', type: 'bool', def: false, label: 'صفحة المتصدرين العامة', hint: 'لما تفعّلها بيتعمل لينك عام (بيظهر في تاب «المتصدرين» في الداشبورد) أي حد يفتحه يشوف أعلى المستويات والألعاب والاقتصاد وبروفايل كل عضو. بيعرض اسم وصورة العضو وأرقامه بس.' },
);

SVC.cmdperms = {
  cat: 'security', icon: '🔐', title: 'صلاحيات الأوامر',
  desc: 'تحكم مين يقدر يستخدم أمر معين وفين: رتب مسموحة أو ممنوعة، ورومات مسموحة أو ممنوعة لكل أمر. مقفولة افتراضيًا.',
  note: 'اكتب اسم الأمر من غير / (مثلًا rank أو مساره الجديد eco.rank) أو * لكل الأوامر. لو حطيت رتب مسموحة العضو لازم يكون معاه واحدة منهم، ولو حطيت رومات مسموحة الأمر بيشتغل فيها بس. المنع بيغلب السماح. أصحاب صلاحية Administrator مش بيتأثروا.',
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل صلاحيات الأوامر' },
    {
      key: 'rules', type: 'list', max: 30, label: 'القواعد', addLabel: 'إضافة قاعدة', itemTitle: 'command',
      item: [
        hidden,
        { key: 'command', type: 'text', max: 40, label: 'اسم الأمر (أو * لكل الأوامر)' },
        { key: 'allow_roles', type: 'roles', label: 'رتب مسموحة (فاضي = الكل)' },
        { key: 'deny_roles', type: 'roles', label: 'رتب ممنوعة' },
        { key: 'allow_channels', type: 'channels', label: 'رومات مسموحة (فاضي = كل الرومات)' },
        { key: 'deny_channels', type: 'channels', label: 'رومات ممنوعة' },
        { key: 'message', type: 'text', max: 150, def: 'مش مسموحلك تستخدم الأمر ده هنا.', label: 'رسالة المنع' },
      ],
    },
  ],
};

SVC.translate = {
  cat: 'fun', icon: '🌐', title: 'الترجمة',
  desc: 'العضو يضغط ريأكشن علم (🇬🇧 🇫🇷 🇸🇦...) على أي رسالة فالبوت يترجمها له، وتقدر تفعّل ترجمة تلقائية لروم معين. مقفولة افتراضيًا.',
  note: 'الترجمة بتستخدم نقطة ترجمة جوجل العامة من غير مفتاح (غير رسمية) فممكن تقف في أي وقت. البوت بيترجم نص حتى 1000 حرف.',
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل الترجمة' },
    { key: 'flag_enabled', type: 'bool', def: true, label: 'ترجمة بريأكشن العلم' },
    { key: 'flag_cooldown', type: 'number', min: 3, max: 300, def: 10, label: 'مدة الانتظار بين ترجمات نفس العضو (ثواني)' },
    { key: 'ignore_channels', type: 'channels', label: 'رومات الريأكشن فيها مش بيترجم' },
    {
      key: 'auto', type: 'list', max: 10, label: 'ترجمة تلقائية لروم', addLabel: 'إضافة روم', itemTitle: 'lang',
      item: [
        hidden,
        { key: 'channel', type: CH, label: 'الروم' },
        { key: 'lang', type: 'select', def: 'en', label: 'اللغة المطلوبة', options: [
          ['en', 'English'], ['ar', 'العربية'], ['fr', 'Français'], ['de', 'Deutsch'],
          ['es', 'Español'], ['tr', 'Türkçe'], ['ru', 'Русский'], ['it', 'Italiano'],
        ] },
      ],
    },
  ],
};

SVC.confessions = {
  cat: 'fun', icon: '🤫', title: 'الاعترافات المجهولة',
  desc: 'أي رسالة بيكتبها عضو في روم الاعترافات البوت بيمسحها وينشرها مجهولة برقم (اعتراف #12). مقفولة افتراضيًا.',
  note: 'لازم البوت يكون معاه صلاحية إدارة الرسائل في الروم. لو حطيت روم سجل الإدارة هيتسجل فيه كاتب كل اعتراف (للإدارة بس) عشان لو حصل إساءة، سيبه فاضي لو عايز مجهول تمامًا. الأعضاء مش بيعرفوا إن في سجل، فاعتمد على سياسة السيرفر.',
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل الاعترافات' },
    { key: 'channel', type: CH, label: 'روم الاعترافات' },
    { key: 'cooldown', type: 'number', min: 0, max: 3600, def: 60, label: 'الانتظار بين اعتراف واتنين لنفس العضو (ثواني)' },
    { key: 'max_len', type: 'number', min: 20, max: 1900, def: 1000, label: 'أقصى طول للاعتراف' },
    { key: 'blocked_roles', type: 'roles', label: 'رتب ممنوعة من الاعتراف' },
    { key: 'staff_log', type: CH, label: 'روم سجل الإدارة (اختياري، بيسجل الكاتب)' },
  ],
};

SVC.chatgames = {
  cat: 'fun', icon: '🔢', title: 'ألعاب الشات (عدّ وسلسلة كلمات)',
  desc: 'روم عدّ: الأعضاء يعدّوا 1، 2، 3 بالترتيب من غير ما نفس العضو يعد مرتين ورا بعض. روم سلسلة كلمات: كل كلمة لازم تبدأ بآخر حرف من الكلمة اللي قبلها. مقفولة افتراضيًا.',
  note: 'لازم البوت يكون معاه صلاحية إدارة الرسائل عشان يمسح الرسائل الغلط. سلسلة الكلمات بتتجاهل التشكيل وبتوحّد (أ إ آ) و(ة ه) و(ى ي) وبتمنع تكرار الكلمة.',
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل ألعاب الشات' },
    { key: 'counting_channel', type: CH, label: 'روم العدّ' },
    { key: 'counting_reset', type: 'bool', def: true, label: 'الرجوع لـ 1 لما حد يغلط' },
    { key: 'wordchain_channel', type: CH, label: 'روم سلسلة الكلمات' },
  ],
};

SVC.appeals = {
  cat: 'security', icon: '⚖️', title: 'استئناف الحظر',
  desc: 'لما عضو يتحظر البوت يبعتله رسالة في الخاص (عربي وإنجليزي) فيها زرار طلب استئناف. الطلب يوصل لروم الإدارة بأزرار قبول (يفك الحظر ويبعت دعوة) أو رفض (مع سبب لو حبيت). مقفولة افتراضيًا.',
  note: 'الزرار بيشتغل من الخاص حتى لو العضو مش في أي سيرفر مشترك مع البوت. لو الخاص مقفول عند العضو بيتسجل تنبيه في روم الإدارة ومفيش طريقة استئناف ليه. الحظر المؤقت (tempban) مش بيبعت استئناف. لازم البوت يكون معاه صلاحية Ban Members، وللدعوة صلاحية Create Invite.',
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل استئناف الحظر' },
    { key: 'channel', type: CH, label: 'روم طلبات الاستئناف (للإدارة)' },
    { key: 'staff_role', type: RL, label: 'رتبة الإدارة اللي بتتمنشن وتقرر' },
    { key: 'wait_days', type: 'number', min: 0, max: 365, def: 7, label: 'الاستئناف متاح بعد كام يوم من الحظر (0 = فورًا)' },
    { key: 'reject_wait_days', type: 'number', min: 0, max: 365, def: 30, label: 'الانتظار بعد الرفض قبل استئناف جديد (أيام)' },
    { key: 'expire_days', type: 'number', min: 1, max: 60, def: 7, label: 'الطلب يتقفل لوحده بعد كام يوم من غير قرار' },
    { key: 'invite_channel', type: CH, label: 'روم الدعوة اللي تتبعت عند القبول (فاضي = روم القواعد أو النظام)' },
    { key: 'rules_url', type: 'text', max: 300, label: 'رابط قواعد السيرفر (اختياري، يظهر كزرار)' },
    { key: 'intro', type: 'textarea', max: 600, label: 'نص مخصص في رسالة الحظر (اختياري)' },
  ],
};

SVC.modmail = {
  cat: 'server', icon: '📨', title: 'مودميل (رسائل الإدارة الخاصة)',
  desc: 'العضو يكلم البوت في الخاص فيتفتح له روم خاص عند الإدارة. رد الإدارة في الروم بيوصله في الخاص، وزرار الإغلاق بيحفظ نسخة المحادثة في روم السجل. مقفول افتراضيًا.',
  note: 'لو البوت في أكتر من سيرفر مفعّل فيهم المودميل، العضو بيختار السيرفر. أي رسالة في الروم بتتبعت للعضو، ولو بدأتها بـ // تفضل ملاحظة داخلية للإدارة بس. لازم تفعيل استقبال رسائل الخاص في البوت (ملف index.js).',
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل المودميل' },
    { key: 'category', type: CAT, label: 'كاتيجوري روومات المودميل' },
    { key: 'staff_role', type: RL, label: 'رتبة الإدارة اللي بتشوف الرومات' },
    { key: 'log_channel', type: CH, label: 'روم سجل المحادثات المقفولة' },
    { key: 'greeting', type: 'textarea', max: 600, def: 'وصلت رسالتك للإدارة. هنرد عليك هنا في أقرب وقت.', label: 'رسالة الترحيب للعضو' },
  ],
};

SVC.staffdm = {
  cat: 'server', icon: '💬', title: 'رسائل الإدارة الرسمية',
  desc: 'الإدارة تبعت رسالة رسمية لعضو في الخاص (من أمر /staffdm أو من صفحة «رسائل الإدارة» في الداشبورد) بشكل احترافي باسم السيرفر، والعضو يرد خلال مدة محددة (افتراضي 48 ساعة). الرد بيوصل لروم الإدارة بأزرار: رد، تمديد، إغلاق مع نسخة المحادثة، وسجل العضو. مقفولة افتراضيًا.',
  note: 'العضو يرد من زرار الرد أو بكتابة رده في الخاص. لو الخاص مقفول عند العضو بتظهر رسالة فشل. أمر /staffdm للي معاه صلاحية Manage Messages أو رتبة الإدارة. لو المودميل شغال برضو، رد العضو المكتوب في الخاص ممكن يفتح محادثة مودميل كمان، فاستخدم زرار الرد أو أوقف المودميل.',
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل رسائل الإدارة' },
    { key: 'staff_channel', type: CH, label: 'روم الإدارة (بتوصل فيه الردود وسجل الإرسال)' },
    { key: 'staff_role', type: RL, label: 'رتبة الإدارة (بتتمنشن وتقدر ترد)' },
    { key: 'default_hours', type: 'number', min: 1, max: 720, def: 48, label: 'مدة الرد الافتراضية (ساعات)' },
    { key: 'display_name', type: 'text', max: 60, def: 'فريق الإدارة', label: 'الاسم الظاهر للعضو كمرسل' },
  ],
};

SVC.entrance = {
  cat: 'fun', icon: '🔔', title: 'صوت الدخول',
  desc: 'لما شخص محدد يدخل أي روم صوتي، البوت يدخل ويشغّل مقطع قصير مخصوص له ويخرج. بتضيف المقاطع وتحدد لكل مقطع الأشخاص من صفحة «صوت الدخول» في القائمة الجانبية.',
  note: 'بيشتغل كل مرة الشخص يدخل (من غير فترة انتظار). لو فيه موسيقى شغالة في السيرفر أو البوت مشغول بدخول تاني، بيتخطى بدل ما يقاطع. البوت محتاج صلاحية Connect و Speak في الروم.',
  extra: 'entrance',
  fields: [
    { key: 'enabled', type: 'bool', def: true, label: 'تفعيل صوت الدخول' },
  ],
};

SVC.ticketrating = {
  cat: 'server', icon: '⭐', title: 'تقييم التذاكر',
  desc: 'بعد ما التذكرة تتقفل، البوت يبعت لصاحبها في الخاص أزرار من 1 إلى 5 نجوم (وتعليق اختياري). النتايج والمتوسطات بتظهر في صفحة «الإشراف والتذاكر».',
  note: 'بيتبعت مرة واحدة لكل تذكرة بعد الإقفال. لو الخاص مقفول عند العضو مش بيتبعت حاجة. التقييمات بتتحسب من وقت تشغيل الخدمة.',
  fields: [
    { key: 'enabled', type: 'bool', def: true, label: 'تفعيل تقييم التذاكر' },
  ],
};

SVC.xpboost = {
  cat: 'server', icon: '🚀', title: 'مضاعف الخبرة',
  desc: 'ضاعف نقاط الخبرة (XP) للرسائل في رومات معيّنة، وللبوسترز. بيتضرب مع «معدل الخبرة حسب الرتبة» في خدمة المستويات.',
  note: 'بيشتغل على خبرة الرسائل بس (مش الصوت). التعديل بيتطبق خلال نص دقيقة.',
  fields: [
    { key: 'enabled', type: 'bool', def: true, label: 'تفعيل مضاعف الخبرة' },
    {
      key: 'rooms', type: 'list', max: 15, label: 'مضاعف حسب الروم', addLabel: 'إضافة روم',
      item: [{ key: 'channel', type: CH, label: 'الروم' }, { key: 'mult', type: 'select', def: '2', label: 'المعدل', options: [['0.25', '0.25x'], ['0.5', '0.5x'], ['1.5', '1.5x'], ['2', '2x'], ['3', '3x'], ['5', '5x']] }],
    },
    { key: 'booster_mult', type: 'select', def: '1', label: 'مضاعف للبوسترز (اللي عاملين Boost)', options: [['1', 'بدون'], ['1.25', '1.25x'], ['1.5', '1.5x'], ['2', '2x'], ['3', '3x']] },
  ],
};

SVC.lottery = {
  cat: 'server', icon: '🎰', title: 'اليانصيب الأسبوعي',
  desc: 'البوت بينشر رسالة فيها زرار «اشترِ تذكرة» بعملات السيرفر. في ميعاد السحب بيختار فايز (كل تذكرة فرصة) والجايزة = كل اللي اتدفع في التذاكر، وبعدها بيبدأ جولة جديدة لوحده.',
  note: 'بيشتغل بعد تشغيل ملف zlottery.js في البوت. الميعاد بتوقيت القاهرة. تغيير الميعاد أو السعر بيتطبق على الجولة الجاية (مش الشغالة دلوقتي). لو مفيش حد اشترى تذكرة، الجولة بتتلغي وتبدأ واحدة جديدة.',
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل اليانصيب' },
    { key: 'channel', type: CH, label: 'روم اليانصيب' },
    { key: 'price', type: 'number', min: 1, max: 1000000, def: 100, label: 'سعر التذكرة (عملة)' },
    { key: 'max_per_user', type: 'number', min: 1, max: 1000, def: 10, label: 'أقصى عدد تذاكر للشخص في الجولة' },
    { key: 'draw_day', type: 'select', def: '5', label: 'يوم السحب', options: [['0', 'الأحد'], ['1', 'الاتنين'], ['2', 'التلات'], ['3', 'الأربع'], ['4', 'الخميس'], ['5', 'الجمعة'], ['6', 'السبت']] },
    { key: 'draw_hour', type: 'select', def: '20', label: 'ساعة السحب (بتوقيت القاهرة)', options: [['0', '00:00'],['1', '01:00'],['2', '02:00'],['3', '03:00'],['4', '04:00'],['5', '05:00'],['6', '06:00'],['7', '07:00'],['8', '08:00'],['9', '09:00'],['10', '10:00'],['11', '11:00'],['12', '12:00'],['13', '13:00'],['14', '14:00'],['15', '15:00'],['16', '16:00'],['17', '17:00'],['18', '18:00'],['19', '19:00'],['20', '20:00'],['21', '21:00'],['22', '22:00'],['23', '23:00']] },
  ],
};

SVC.language = {
  cat: 'server', icon: '🌐', title: 'لغة البوت في السيرفر',
  desc: 'اختار لغة ردود البوت في السيرفر: عربي (الافتراضي) أو English، ولهجة الردود العربية: مصري أو خليجي أو شامي أو فصحى. أوصاف الأوامر في ديسكورد بتظهر تلقائيًا بالإنجليزي لأي مستخدم ديسكورده إنجليزي.',
  note: 'الترجمة للإنجليزي تلقائية لردود الأوامر والأزرار. لو الترجمة فشلت أو اتأخرت الرد بيظهر بالعربي. اللهجة بتأثر على ردود البوت العربية الجاهزة بس. الرسائل اللي الإدارة كاتباها بنفسها (ترحيب، تذاكر، ردود مخصصة) بتفضل زي ما كتبتها.',
  fields: [
    { key: 'language', type: 'select', def: 'ar', label: 'لغة الردود', options: [['ar', 'العربية'], ['en', 'English']] },
    // عقد اللهجة مع البوت: بتتخزن في service_config.config (خدمة language) تحت مفتاح dialect
    { key: 'dialect', type: 'select', def: 'masri', label: 'لهجة الردود العربية', options: [['masri', 'مصري'], ['khaliji', 'خليجي'], ['shami', 'شامي'], ['fusha', 'فصحى']], hint: 'اللهجة اللي البوت بيرد بيها بالعربي في السيرفر ده. الافتراضي: مصري.' },
  ],
};

SVC.style = {
  cat: 'server', icon: '🎨', title: 'ستايل رسائل البوت',
  desc: 'شكل موحّد لرسائل البوت: لون وفوتر ثابت لأي رسالة إيمبد، وكارت حالة احترافي بأزرار في /botinfo. شغّال افتراضيًا.',
  note: 'لو قفلته الرسائل ترجع لشكلها الأصلي في السيرفر ده. الرسائل اللي الإدارة مصمماها بنفسها (فوتر أو لون خاص) مش بتتغير.',
  fields: [
    { key: 'enabled', type: 'bool', def: true, label: 'تفعيل الستايل الموحّد' },
  ],
};

SVC.ticketai = {
  cat: 'server', icon: '🤖', title: 'مساعد التذاكر الذكي',
  desc: 'بيرد تلقائيًا على أول رسالة العضو في التذكرة من أسئلة وأجوبة انت كاتبها (مطابقة بالكلمات المفتاحية، مجانًا بدون أي API). لو مفيش إجابة مناسبة أو العضو طلب الإدارة بينادي فريق الدعم ويسكت. مقفولة افتراضيًا.',
  note: 'مش بيخترع إجابات: بيرد بس من القايمة. الأجوبة الجاهزة هنا مبدئية وتقدر تعدّلها أو تمسحها. اكتب الكلمات المفتاحية مفصولة بفاصلة. لو عضو كتب رسالة تانية بعد الرد، أو رد حد من الإدارة في التذكرة، المساعد بيسكت ويسيبها للإدارة. بيشتغل بس جوه رومات التذاكر المفتوحة.',
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل مساعد التذاكر' },
    { key: 'sensitivity', type: 'select', def: 'normal', label: 'حساسية المطابقة', options: [['strict', 'صارمة (يرد لما يكون متأكد)'], ['normal', 'عادية'], ['loose', 'متساهلة (يرد بكلمة واحدة)']] },
    { key: 'escalate_role', type: RL, label: 'رتبة تتنادى لما يحوّل للإدارة (اختياري، بتضاف لرتب فريق الدعم في اللوحة)' },
    { key: 'handoff_text', type: 'textarea', max: 500, def: 'نادّيت فريق الدعم وهيرد عليك هنا. اكتب تفاصيل مشكلتك لحد ما يوصلوا.', label: 'رسالة التحويل للإدارة' },
    {
      key: 'items', type: 'list', max: 30, label: 'الأسئلة والأجوبة', addLabel: 'إضافة سؤال', itemTitle: 'name', def: TICKETAI_STARTER,
      item: [
        hidden,
        { key: 'name', type: 'text', max: 60, label: 'اسم الموضوع (للعرض)' },
        { key: 'enabled', type: 'bool', def: true, label: 'مفعّل' },
        { key: 'keywords', type: 'textarea', max: 600, label: 'الكلمات المفتاحية', hint: 'مفصولة بفاصلة أو سطر جديد. الجملة بتتطابق لو كل كلماتها موجودة في رسالة العضو.' },
        { key: 'answer', type: 'textarea', max: 1500, label: 'الإجابة' },
        { key: 'escalate', type: 'bool', def: false, label: 'بعد الإجابة نادي الإدارة فورًا' },
      ],
    },
  ],
};



SVC.timedroles = {
  cat: 'server', icon: '⏳', title: 'الرتب الزمنية',
  desc: 'رتبة تلقائية بعد مدة في السيرفر (مثلًا «عضو قديم» بعد 30 يوم)، رتب مؤقتة بتتشال لوحدها، واسترجاع رتب العضو لو رجع للسيرفر. مقفولة افتراضيًا.',
  note: 'البوت بيفحص كل 30 دقيقة. لازم رتبة البوت تكون أعلى من الرتب دي. لو الإدارة شالت رتبة من عضو يدويًا، البوت مش بيرجّعها تاني.',
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل الرتب الزمنية' },
    {
      key: 'rules', type: 'list', max: 10, label: 'القواعد', addLabel: 'إضافة قاعدة', itemTitle: 'name',
      item: [
        hidden,
        { key: 'name', type: 'text', max: 40, label: 'اسم القاعدة (للعرض)' },
        { key: 'role', type: RL, label: 'الرتبة' },
        { key: 'after_days', type: 'number', min: 0, max: 3650, def: 30, label: 'تتدّي بعد كام يوم من دخول السيرفر (0 = فورًا)' },
        { key: 'remove_days', type: 'number', min: 0, max: 3650, def: 0, label: 'تتشال بعد كام يوم من ما اتدّت (0 = مش بتتشال)' },
        { key: 'skip_bots', type: 'bool', def: true, label: 'تجاهل البوتات' },
      ],
    },
    { key: 'restore_enabled', type: 'bool', def: false, label: 'استرجاع رتب العضو لما يرجع للسيرفر' },
    { key: 'restore_days', type: 'number', min: 1, max: 365, def: 30, label: 'الاسترجاع بيشتغل لو رجع خلال كام يوم' },
    { key: 'restore_exclude', type: 'roles', label: 'رتب مستثناة من الاسترجاع (الإدارة مثلًا)' },
  ],
};

SVC.autoreply.fields = [{
  key: 'rules', type: 'list', max: 50, label: 'الردود', addLabel: 'إضافة رد', itemTitle: 'trigger',
  item: [
    { key: 'trigger', type: 'textarea', max: 300, label: 'الكلمات المفعِّلة (بفاصلة أو سطر لكل كلمة)' },
    { key: 'response', type: 'textarea', max: 1500, label: 'الردود (سطر لكل رد — بيتختار واحد عشوائي)', hint: 'متغيرات: [user] [userName] [serverName]' },
    { key: 'mode', type: 'select', label: 'المطابقة', def: 'contains', options: [['contains', 'تحتوي'], ['exact', 'تطابق تمامًا'], ['starts', 'تبدأ بـ']] },
    { key: 'channels_mode', type: 'select', def: 'all', label: 'الرومات', options: [['all', 'كل الرومات'], ['only', 'في هذه الرومات فقط'], ['except', 'كل الرومات ما عدا']] },
    { key: 'channels', type: 'channels', label: 'قائمة الرومات' },
    { key: 'roles_mode', type: 'select', def: 'all', label: 'الرتب', options: [['all', 'كل الأعضاء'], ['only', 'أصحاب هذه الرتب فقط'], ['except', 'الكل ما عدا هذه الرتب']] },
    { key: 'roles', type: 'roles', label: 'قائمة الرتب' },
    { key: 'delete_trigger', type: 'bool', def: false, label: 'حذف رسالة العضو بعد الرد' },
  ],
}];

// حقول خلفية/لون بطاقة الرانك بتتحط قبل باقي إعدادات صورة الرانك على طول،
// عشان كل إعدادات الصورة تفضل في كارت واحد «الصورة والألوان» بدل كارتين بنفس الاسم
const rankImgAt = SVC.levels.fields.findIndex((f) => f.key === 'image_enabled');
SVC.levels.fields.splice(rankImgAt < 0 ? SVC.levels.fields.length : rankImgAt, 0,
  { key: 'card_bg', type: 'imageurl', def: '', label: 'خلفية بطاقة الرانك (رابط صورة)', hint: 'بتظهر في أمر /rank. الأفضل 900×260.' },
  COLOR_F('card_color', 'لون بطاقة الرانك', '#7c5cff'),
);

SVC.welcome.fields.find((f) => f.key === 'welcome_msg').vars = [...U, ['inviter', 'منشن الداعي'], ['inviterName', 'اسم الداعي'], ['invitesCount', 'عدد دعوات الداعي'], ['inviteCode', 'كود الدعوة']];
SVC.welcome.note = 'متغيرات الدعوات بتحتاج صلاحية Manage Server للبوت.';

SVC.music = {
  cat: 'fun', icon: '🎵', title: 'موسيقى', extra: 'musiccontrol',
  desc: 'تشغيل من YouTube وSoundCloud وSpotify، لوحة تحكم بأزرار، قوائم تشغيل، وبحث.',
  commands: ['/play', '/music playnext', '/music join', '/music leave', '/music skip', '/music skipto', '/music stop', '/music pause', '/music resume', '/music seek', '/music queue', '/music nowplaying', '/music volume', '/music loop', '/music shuffle', '/music remove', '/music search', '/music 24h', '/music lyrics', '/music dj filter', '/music edit move', '/playlist'],
  fields: [
    { key: 'default_volume', type: 'number', min: 1, max: 100, def: 50, label: 'مستوى الصوت الافتراضي' },
    { key: 'vol_step', type: 'number', min: 1, max: 50, def: 10, label: 'خطوة رفع/خفض الصوت' },
    { key: 'seek_step', type: 'number', min: 1, max: 120, def: 10, label: 'خطوة التقديم/التأخير (ثواني)' },
    { key: 'auto_panel', type: 'bool', def: true, label: 'إرسال لوحة التحكم تلقائيًا مع كل مقطع' },
    { key: 'stay247', type: 'bool', def: false, label: 'البقاء في الروم الصوتي 24 ساعة' },
    { key: 'voice_timer', type: 'bool', def: true, label: '⏱️ مؤقّت وقت التشغيل في الروم الصوتي', hint: 'بيعرض مدة وجود البوت في الروم (HH:MM:SS) في حالة الروم وبيتحدّث كل 5 ثوانٍ.' },
    { key: 'dj_mode', type: 'bool', def: false, label: 'وضع DJ (تقييد أوامر التحكم)', hint: 'لما يبقى شغال: التخطي والإيقاف والإزالة والانتقال لرتبة DJ أو الإدارة بس — وصاحب الأغنية يقدر يخطّي أغنيته هو.' },
    { key: 'dj_role_id', type: RL, label: 'رتبة DJ' },
    { key: 'max_queue', type: 'number', min: 1, max: 1000, def: 200, label: 'أقصى عدد مقاطع في قائمة الانتظار' },
    { key: 'max_track_minutes', type: 'number', min: 1, max: 1440, def: 60, label: 'أقصى مدة للمقطع الواحد (دقائق)' },
  ],
};

SVC.fun = {
  cat: 'fun', icon: '🎲', title: 'التسلية والألعاب',
  desc: 'ألعاب سريعة وجماعية (روليت، كراسي، إكس أو)، نقاط ألعاب، حدث تلقائي، وقالب فوز.',
  commands: ['/minigame', '/game', '/game-event', '/game-start', '/game-stop', '/arcade', '/quote-tweet', '/8ball', '/coinflip', '/dice', '/rps', '/choose'],
  fields: [
    { key: 'points_per_win', type: 'number', min: 1, max: 100, def: 1, label: 'نقاط الفوز' },
    { key: 'event_minutes', type: 'number', min: 5, max: 1440, def: 30, label: 'كل كام دقيقة لعبة في «حدث الألعاب»' },
    { key: 'win_bg', type: 'imageurl', def: '', label: 'قالب الفوز (رابط صورة خلفية)', hint: 'فاضي = رسالة بدون صورة.' },
    { key: 'show_username', type: 'bool', def: true, label: 'إظهار اسم الفائز على الصورة' },
    { key: 'arcade_time', type: 'number', min: 8, max: 120, def: 20, label: 'وقت الإجابة في ألعاب /arcade (ثواني)', hint: 'بتتطبق على كل ألعاب /arcade (الجولات المتتالية بتشتغل لحد /arcade stop).' },
    { key: 'arcade_delay', type: 'number', min: 2, max: 60, def: 5, label: 'الراحة بين جولات /arcade (ثواني)' },
    { key: 'arcade_idle_stop', type: 'number', min: 1, max: 10, def: 3, label: 'إيقاف /arcade تلقائيًا بعد كام جولة من غير إجابة' },
    { key: 'continuous_channels', type: 'channels', label: 'رومات اللعبة المستمرة', hint: 'اللعبة بتشتغل لوحدها جولة ورا جولة في الرومات دي، وما بتقف غير بأمر /game-stop (وتشتغل تاني بـ /game-start).' },
    { key: 'continuous_time', type: 'number', min: 10, max: 120, def: 30, label: 'وقت الإجابة في كل جولة (ثواني)' },
    { key: 'continuous_delay', type: 'number', min: 3, max: 300, def: 8, label: 'الراحة بين الجولات (ثواني)' },
  ],
};

// ===== الخدمات الإسلامية =====
const PERIODIC = (icon, title, desc) => ({
  cat: 'islamic', icon, title, desc,
  note: 'أقل فترة 20 دقيقة وأقصاها 48 ساعة. الاسم والصورة المخصصة بتتبعت عبر Webhook (محتاج صلاحية Manage Webhooks).',
  fields: [
    { key: 'channel', type: CH, label: 'القناة النصية للإرسال' },
    { key: 'interval_minutes', type: 'number', min: 20, max: 2880, def: 30, label: 'الفترة التكرارية (دقائق)' },
    { key: 'mention_role', type: RL, label: 'رتبة الإشعارات (منشن)' },
    { key: 'color', type: 'color', def: '#17b7ad', label: 'لون الأمبد' },
    { key: 'webhook_name', type: 'text', max: 80, def: '', label: 'اسم مخصص للبوت (اختياري)' },
    { key: 'webhook_avatar', type: 'imageurl', def: '', label: 'رابط صورة مخصصة للبوت (اختياري)' },
  ],
});
SVC.adhkar = PERIODIC('📿', 'الأذكار التلقائية', 'أذكار بتتبعت تلقائيًا في روم بفترة تحددها.');
SVC.duas = PERIODIC('🤲', 'الأدعية الدورية', 'أدعية دورية بتتبعت تلقائيًا في روم.');
SVC.quran = PERIODIC('📖', 'ريلز الآيات القرآنية', 'آية عشوائية مع رابط تلاوة بصوت مشاري العفاسي.');
SVC.learnverse = PERIODIC('🕌', 'علمني آية وتفسير', 'آية عشوائية مع التفسير الميسر.');
SVC.occasions = {
  cat: 'islamic', icon: '🌙', title: 'المناسبات الإسلامية والتقويم الهجري',
  desc: 'بينشر البوت تنبيه في روم تحدده في المناسبات: رأس السنة الهجرية، عاشوراء، رمضان والعشر الأواخر، العيدين، عرفة، أيام البيض، وجمعة الكهف. بالتاريخ الهجري. مقفولة افتراضيًا.',
  note: 'الحساب بتقويم أم القرى بتوقيت القاهرة وممكن يختلف يوم عن رؤية دار الإفتاء المصرية: استخدم «تعديل التاريخ الهجري» (-1 / +1) لتصحيحه. كل مناسبة بتتبعت مرة واحدة في اليوم.',
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل تنبيهات المناسبات' },
    { key: 'channel', type: CH, label: 'الروم اللي هتتنشر فيه' },
    { key: 'mention_role', type: RL, label: 'رتبة الإشعارات (منشن، اختياري)' },
    { key: 'hour', type: 'number', min: 0, max: 23, def: 8, label: 'ساعة النشر (بتوقيت القاهرة)' },
    { key: 'hijri_offset', type: 'select', def: '0', label: 'تعديل التاريخ الهجري', options: [['0', 'بدون تعديل'], ['-1', 'يوم أقل'], ['1', 'يوم أكتر']] },
    { key: 'major', type: 'bool', def: true, label: 'المناسبات الكبرى (رمضان، العيدين، عرفة، عاشوراء، رأس السنة...)' },
    { key: 'white_days', type: 'bool', def: true, label: 'تنبيه الأيام البيض (13 من كل شهر هجري)' },
    { key: 'friday', type: 'bool', def: true, label: 'تذكير الجمعة (سورة الكهف والصلاة على النبي)' },
    { key: 'monthu', type: 'bool', def: false, label: 'تذكير صيام الاثنين والخميس' },
    { key: 'color', type: 'color', def: '#17b7ad', label: 'لون الأمبد' },
    { key: 'seasonal_mode', type: 'bool', def: false, label: '🌙 الوضع الموسمي (رمضان)', hint: 'لما يبقى شغال وفي رمضان: رسالة الترحيب بتتبدل بالنص الموسمي، ومنشورات الأذان بيبقى فيها إبراز للإمساك والإفطار.' },
    { key: 'seasonal_welcome_text', type: 'textarea', max: 500, def: '', label: 'نص الترحيب الموسمي', hint: 'بيتبعت بدل رسالة الترحيب العادية في رمضان. متغيرات: {user} {userName} {serverName} {memberCount} — نفس متغيرات رسالة الترحيب في خدمة الترحيب.' },
    { key: 'seasonal_quiz', type: 'bool', def: false, label: 'مسابقة رمضان', hint: 'بيعلن عن مسابقة موسمية مع بداية رمضان وبيضاعف نقاط المسابقات خلال الشهر (لو خدمة المسابقات شغالة).' },
  ],
};
SVC.quiz = {
  cat: 'islamic', icon: '🧠', title: 'المسابقة الدينية اليومية',
  desc: 'سؤال ديني كل يوم بـ 4 اختيارات (أزرار) في روم تحدده. الإجابة الصح بتكسّب عملات الاقتصاد والأول بياخد الضعف. لكل عضو محاولة واحدة. مقفولة افتراضيًا.',
  note: 'الأسئلة مختارة من بنك أسئلة جاهز (حوالي 59 سؤال عام، بتتكرر بعد ما تخلص). السؤال بيتقفل بعد المدة وبيظهر الإجابة والفائز الأول. العملات بتتحط في رصيد الاقتصاد (أمر /balance).',
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل المسابقة اليومية' },
    { key: 'channel', type: CH, label: 'روم المسابقة' },
    { key: 'mention_role', type: RL, label: 'رتبة الإشعارات (منشن، اختياري)' },
    { key: 'hour', type: 'number', min: 0, max: 23, def: 18, label: 'ساعة نشر السؤال (بتوقيت القاهرة)' },
    { key: 'reward', type: 'number', min: 1, max: 100000, def: 30, label: 'عملات الإجابة الصح (الأول ياخد الضعف)' },
    { key: 'close_hours', type: 'number', min: 1, max: 48, def: 12, label: 'مدة السؤال بالساعات قبل ما يتقفل ويظهر الحل' },
    { key: 'color', type: 'color', def: '#17b7ad', label: 'لون الأمبد' },
  ],
};
SVC.weeklygames = {
  cat: 'fun', icon: '🏆', title: 'بطل الألعاب الأسبوعي',
  desc: 'كل أسبوع (الاثنين) البوت بينشر أكتر 3 أعضاء كسبوا نقاط ألعاب الأسبوع اللي فات، ويديهم جوايز عملات اقتصاد، والأول ممكن ياخد رتبة «البطل». مقفولة افتراضيًا.',
  note: 'الأسبوع بيتحسب من الاثنين للاثنين بتوقيت القاهرة، من نقاط الألعاب (أمر /games points). أول أسبوع بعد التفعيل هو بداية العدّ، فالجوايز الأولى بتتوزع الاثنين اللي بعده. أمر /gamesweek بيعرض الترتيب الحالي. رتبة البطل لازم تكون أقل من رتبة البوت.',
  commands: ['/gamesweek'],
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل بطل الألعاب الأسبوعي' },
    { key: 'channel', type: CH, label: 'روم إعلان الأبطال' },
    { key: 'mention_role', type: RL, label: 'رتبة الإشعارات (منشن، اختياري)' },
    { key: 'hour', type: 'number', min: 0, max: 23, def: 12, label: 'ساعة الإعلان يوم الاثنين (بتوقيت القاهرة)' },
    { key: 'prize1', type: 'number', min: 0, max: 10000000, def: 100, label: 'جايزة المركز الأول (عملات)' },
    { key: 'prize2', type: 'number', min: 0, max: 10000000, def: 50, label: 'جايزة المركز التاني (عملات)' },
    { key: 'prize3', type: 'number', min: 0, max: 10000000, def: 20, label: 'جايزة المركز التالت (عملات)' },
    { key: 'champion_role', type: RL, label: 'رتبة «البطل» للأول (اختياري، بتتنقل كل أسبوع)' },
    { key: 'color', type: 'color', def: '#f5b301', label: 'لون الأمبد' },
  ],
};
SVC.trivia = {
  cat: 'fun', icon: '🎯', title: 'لعبة الأسئلة (من سيربح)',
  desc: 'العضو يكتب /trivia ويلعب 9 أسئلة بتصعب (ثقافة عامة، علوم، جغرافيا، رياضة أو منوّعات). فيه مساعدة 50:50 مرة واحدة، ونقطتين أمان بعد السؤال 3 و6، وممكن ينسحب ياخد اللي وصله. الجايزة عملات الاقتصاد. مقفولة افتراضيًا.',
  note: 'الأسئلة من بنك جاهز (12 سؤال لكل موضوع). جايزة كل سؤال = «عملات الأساس» × (1، 2، 3، 5، 8، 12، 20، 35، 50). بالأساس 10 أعلى جايزة 500 عملة. الغلط بيرجّع لآخر نقطة أمان. لكل عضو لعبة واحدة شغالة في نفس الوقت وعدد محاولات يومي (بتوقيت القاهرة).',
  commands: ['/trivia'],
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل لعبة الأسئلة' },
    { key: 'channel', type: CH, label: 'روم اللعبة (فاضي = أي روم)' },
    { key: 'base_reward', type: 'number', min: 1, max: 10000, def: 10, label: 'عملات الأساس (أعلى جايزة = الأساس × 50)' },
    { key: 'max_plays', type: 'number', min: 1, max: 50, def: 3, label: 'عدد المحاولات اليومية لكل عضو' },
    { key: 'question_seconds', type: 'number', min: 15, max: 180, def: 45, label: 'وقت كل سؤال (ثانية)' },
    { key: 'color', type: 'color', def: '#f5b301', label: 'لون الأمبد' },
  ],
};
SVC.mushaf = {
  cat: 'islamic', icon: '📕', title: 'المصحف',
  actions: [{ key: 'mushaf_repost', label: 'إعادة نشر المصحف الآن', fields: [] }],
  desc: 'بيتنشر المصحف في روم القرآن، والعضو يضغط «افتح المصحف» فيقرا الـ604 صفحة بتصفّح بالأزرار وفهرس السور.',
  note: 'اختار روم القرآن وسيب الخدمة مفعّلة: البوت بينشر رسالة المصحف تلقائيًا (خلال دقيقة تقريبًا). لو غيّرت الروم بتتنقل الرسالة، ولو اتحذفت بتتنشر تاني. محتاج صلاحيات: عرض الروم وإرسال الرسائل وتضمين الروابط. الصفحات: مصحف المدينة برواية حفص.',
  fields: [
    { key: 'channel', type: CH, label: 'روم القرآن (القناة النصية)' },
    { key: 'color', type: 'color', def: '#17b7ad', label: 'لون الأمبد' },
  ],
};
SVC.prayer = {
  cat: 'islamic', icon: '🕋', title: 'مواقيت الصلاة والأذان',
  desc: 'تنبيهات مواقيت الصلاة لمدن (حتى 5) مع منشن رتبة، وأذان صوتي اختياري.',
  note: 'اكتب اسم المدينة والدولة بالإنجليزية (مثال: Cairo / Egypt). الأذان الصوتي بيشتغل على بوت MeGz Islamic: الإذاعة بتقف مؤقتًا وترجع بعد الأذان لو في نفس الروم.',
  fields: [{
    key: 'schedules', type: 'list', max: 5, label: 'المواعيد المفعّلة', addLabel: 'إضافة موعد أذان', itemTitle: 'name',
    item: [
      hidden,
      { key: 'name', type: 'text', max: 60, label: 'اسم الموعد (للتنظيم)' },
      { key: 'city', type: 'text', max: 60, label: 'المدينة (City)' },
      { key: 'country', type: 'text', max: 60, label: 'الدولة (Country)' },
      { key: 'method', type: 'select', def: '5', label: 'حساب الوقت (Method)', options: [['5', 'الهيئة المصرية العامة للمساحة'], ['4', 'أم القرى (مكة)'], ['3', 'رابطة العالم الإسلامي'], ['2', 'ISNA'], ['1', 'جامعة العلوم الإسلامية - كراتشي'], ['8', 'الخليج'], ['9', 'الكويت'], ['10', 'قطر'], ['13', 'ديانت (تركيا)']] },
      { key: 'asr', type: 'select', def: 'shafi', label: 'مذهب العصر', options: [['shafi', 'جمهور (الشافعي)'], ['hanafi', 'حنفي']] },
      { key: 'channel', type: CH, label: 'القناة النصية للتنبيه' },
      { key: 'mention_role', type: RL, label: 'رتبة المنشن' },
      { key: 'adhan_voice', type: VC, label: 'روم صوتي للأذان (اختياري)' },
      { key: 'adhan_query', type: 'text', max: 200, def: '', label: 'رابط صوتي مباشر للأذان (فاضي = الأذان الافتراضي)', hint: 'رابط mp3 مباشر بس — البحث بالاسم مش مدعوم على بوت القرآن، أو ارفع أذان مخصوص تحت.' },
      { key: 'adhan_audio', type: 'adhan', label: 'أذان مخصوص من جهازك (اختياري)', hint: 'mp3 / ogg / m4a / wav، حد أقصى 5 دقايق و12 ميجا. لو اترفع، بيتشغّل الملف ده بدل رابط/بحث الأذان.' },
    ],
  }],
};
SVC.quranradio = {
  cat: 'islamic', icon: '📻', title: 'إذاعة القرآن الكريم',
  desc: 'إذاعة قرآن شغالة على طول في روم صوتية مخصصة: المصحف كامل سورة ورا سورة بصوت قارئ تختاره، وبتكمل من مكان ما وقفت.',
  note: 'اختار الروم الصوتية والقارئ وسيب «التشغيل التلقائي» مفعّل: البوت بيدخل الروم وبيشغّل من آخر سورة وصل لها وبيحفظ مكانه. الإذاعة بتفسح الطريق للموسيقى تلقائيًا وبترجع تشتغل بعد ما الموسيقى تخلص. التحكم من هنا أو بأمر /quran في ديسكورد. تقدر كمان تشغّلها من ملفات MP3 محلية على جهاز البوت (المصدر: ملفات محلية) وتحدد لها جدول تشغيل يومي — وأي سورة ملفها مش موجود بتتشغّل أونلاين تلقائيًا.',
  commands: ['/quran'],
  fields: [
    { key: 'channel', type: VC, label: 'الروم الصوتية للإذاعة' },
    { key: 'reciter', type: 'select', def: 'alafasy', label: 'القارئ', options: [['alafasy', 'مشاري راشد العفاسي'], ['abdulbasit', 'عبد الباسط عبد الصمد (مرتل)'], ['husary', 'محمود خليل الحصري'], ['minshawi', 'محمد صديق المنشاوي'], ['maher', 'ماهر المعيقلي'], ['ghamdi', 'سعد الغامدي'], ['faresabbad', 'فارس عباد'], ['qatami', 'ناصر القطامي'], ['dosari', 'ياسر الدوسري'], ['sudais', 'عبد الرحمن السديس'], ['shuraim', 'سعود الشريم'], ['ajmi', 'أحمد بن علي العجمي'], ['jalil', 'خالد الجليل'], ['abkar', 'إدريس أبكر'], ['sobhi', 'إسلام صبحي']] },
    { key: 'autoplay', type: 'bool', def: true, label: 'تشغيل تلقائي ٢٤ ساعة', hint: 'الإذاعة بتشتغل لوحدها مع تشغيل البوت وبترجع لوحدها لو وقفت.' },
    { key: 'loop', type: 'bool', def: true, label: 'إعادة من الفاتحة بعد ختم المصحف' },
    { key: 'voice_timer', type: 'bool', def: true, label: '⏱️ مؤقّت وقت التشغيل في الروم الصوتي', hint: 'بيعرض مدة وجود البوت في الروم (HH:MM:SS) في حالة الروم وبيتحدّث كل 5 ثوانٍ.' },
    { key: 'volume', type: 'number', min: 10, max: 2000, def: 80, label: 'مستوى الصوت (لحد 2000 لو التسجيل واطي)' },
    { key: 'source', type: 'select', def: 'online', label: 'المصدر', options: [['online', 'بث أونلاين'], ['local', 'ملفات محلية']], hint: 'الملفات المحلية بتتقرا من جهاز البوت نفسه — أسرع ومش معتمدة على النت. أي سورة ملفها مش موجود بتتشغّل أونلاين تلقائيًا.' },
    { key: 'local_dir', type: 'text', max: 260, def: 'quran', label: 'فولدر الملفات المحلية', hint: 'مسار نسبي من فولدر البوت أو مسار كامل. الترتيب جوه: <الفولدر>/<كود القارئ>/<رقم السورة>. مثال للعفاسي: quran/alafasy/001.mp3' },
    { key: 'schedule_enabled', type: 'bool', def: false, label: 'جدولة التشغيل', hint: 'الإذاعة تشتغل جوه الفترات دي بس (بتوقيت القاهرة) وبتقف برّاها تلقائيًا. تقدر تضيف أكثر من فترة، وأي فترة ممكن تعدّي نص الليل (مثال: من 22:00 إلى 02:00).' },
    { key: 'schedule_periods', type: 'list', max: 6, label: 'فترات التشغيل', addLabel: 'إضافة فترة', item: [
      { key: 'start', type: 'time', def: '08:00', max: 5, label: 'من الساعة', hint: 'بصيغة 24 ساعة — مثال: 08:00' },
      { key: 'end', type: 'time', def: '20:00', max: 5, label: 'إلى الساعة', hint: 'بصيغة 24 ساعة — مثال: 20:00' },
    ] },
  ],
};

SVC.customcmds = {
  cat: 'auto', icon: '🧩', title: 'الأوامر المخصصة',
  desc: 'اعمل أوامرك الخاصة بالبريفكس (زي !rules أو !ip) والبوت يرد برسالة أو إمبد. تقدر تحدد رتب مسموحة وكول داون.',
  fields: [
    { key: 'prefix', type: 'text', max: 3, def: '!', label: 'البريفكس', hint: 'رمز واحد لحد 3 (مثال: ! أو .)' },
    {
      key: 'commands', type: 'list', max: 50, label: 'الأوامر', addLabel: 'إضافة أمر', itemTitle: 'name',
      item: [
        { key: 'name', type: 'text', max: 30, label: 'اسم الأمر (من غير البريفكس)' },
        { key: 'response', type: 'textarea', max: 1800, label: 'الرد (سطر لكل رد — بيتختار واحد عشوائي)', hint: 'متغيرات: [user] [userName] [serverName] [memberCount]' },
        { key: 'as_embed', type: 'bool', def: false, label: 'يرد كإمبد' },
        { key: 'embed_title', type: 'text', max: 200, label: 'عنوان الإمبد (اختياري)' },
        COLOR_F('embed_color', 'لون الإمبد', '#7c5cff'),
        { key: 'roles_mode', type: 'select', def: 'all', label: 'مين يقدر يستخدمه', options: [['all', 'كل الأعضاء'], ['only', 'أصحاب هذه الرتب فقط']] },
        { key: 'roles', type: 'roles', label: 'الرتب المسموحة' },
        { key: 'cooldown', type: 'number', min: 0, max: 3600, def: 5, label: 'كول داون (ثواني)' },
        { key: 'delete_trigger', type: 'bool', def: false, label: 'حذف رسالة العضو بعد الرد' },
      ],
    },
  ],
};

// ============================================================
// ===== التكامل الكامل (Full-Build) — خدمات وحقول جديدة =====
// ============================================================
const ACTION4 = [['delete', 'حذف فقط'], ['warn', 'حذف + تحذير مسجّل'], ['timeout', 'حذف + تايم أوت'], ['kick', 'حذف + طرد']];
const ACTIONS_EXT = [...ACTIONS_NUKE, ['quarantine', 'حجر الفاعل'], ['timeout', 'تايم أوت للفاعل'], ['panic', 'وضع الذعر']];

// ---------- خدمات جديدة ----------
SVC.imagine = {
  cat: 'fun', icon: '🎨', title: 'توليد الصور',
  desc: 'توليد صور بالذكاء الاصطناعي بأمر /imagine (موديل Gemini للصور)، بحد يومي وتهدئة وقايمة رتب مسموحة. مقفولة افتراضيًا.',
  note: 'بتستخدم نفس مفتاح AI_API_KEY اللي على سيرفر البوت. حدود الخطة المجانية للصور محدودة وبتتغير — لو وصلت للحد البوت بيرد برسالة مهذبة بدل ما يكراش.',
  commands: ['/imagine'],
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل توليد الصور' },
    { key: 'channel', type: CH, label: 'روم توليد الصور (فاضي = كل الرومات)' },
    { key: 'daily_limit', type: 'number', min: 1, max: 200, def: 5, label: 'الحد اليومي للصور لكل عضو' },
    { key: 'cooldown_seconds', type: 'number', min: 0, max: 3600, def: 60, label: 'التهدئة بين الصور (ثواني)' },
    { key: 'model', type: 'text', max: 100, def: 'gemini-2.5-flash-image', label: 'موديل توليد الصور' },
    { key: 'default_aspect', type: 'select', def: '1:1', label: 'أبعاد الصورة الافتراضية', options: [['1:1', '1:1 مربع'], ['16:9', '16:9 عريض'], ['9:16', '9:16 طولي'], ['4:3', '4:3'], ['3:4', '3:4'], ['3:2', '3:2'], ['2:3', '2:3'], ['5:4', '5:4'], ['4:5', '4:5'], ['21:9', '21:9 سينمائي']] },
    { key: 'allowed_roles', type: 'roles', label: 'الرتب المسموح لها (فاضي = الكل)' },
  ],
};

SVC.islamiclib = {
  cat: 'islamic', icon: '📚', title: 'المكتبة الإسلامية',
  desc: 'مكتبة عند الطلب: بحث في الأحاديث، أذكار وأدعية بالتصنيفات، حاسبة زكاة، تسبيح، ومهام يومية بسلسلة إنجاز.',
  commands: ['/islamiclib'],
  fields: [
    { key: 'nisab_egp', type: 'number', min: 0, max: 100000000, def: 0, label: 'نصاب زكاة المال (جنيه) — 0 = غير مضبوط' },
    { key: 'gold_price_egp', type: 'number', min: 0, max: 1000000, def: 0, label: 'سعر جرام الذهب عيار 24 (جنيه)', hint: 'لو اتضبط بيتحسب النصاب منه تلقائيًا (85 جرام) وبيتقدّم على نصاب الزكاة المباشر.' },
  ],
};

SVC.rss = {
  cat: 'auto', icon: '📰', title: 'خلاصات RSS وتنبيهات X',
  desc: 'أي خلاصة RSS/Atom بتتنشر تلقائيًا في روم، وتنبيهات حسابات X (تويتر) بأفضل جهد عبر مرايا RSSHub عامة. مقفولة افتراضيًا.',
  note: 'تنبيهات X بتعتمد على مرايا RSSHub تطوعية ممكن تقع أو تتحجب في أي وقت — مفيش ضمان استمرارية. انستجرام مش مدعوم (مفيش طريق مجاني شغال). المتغيرات في القوالب: {feed} {title} {url} {author} {description}.',
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل الخدمة' },
    { key: 'poll_minutes', type: 'number', min: 5, max: 1440, def: 15, label: 'الفحص كل (دقيقة)' },
    { key: 'channel', type: CH, label: 'روم النشر الافتراضي' },
    { key: 'color', type: 'color', def: '#f26522', label: 'لون الإمبد' },
    { key: 'message', type: 'textarea', max: 1000, label: 'قالب الرسالة الافتراضي', hint: 'متغيرات: {feed} {title} {url} {author} {description}' },
    {
      key: 'feeds', type: 'list', max: 20, label: 'الخلاصات', addLabel: 'إضافة خلاصة', itemTitle: 'name',
      item: [
        hidden,
        { key: 'name', type: 'text', max: 60, label: 'اسم الخلاصة' },
        { key: 'url', type: 'text', max: 500, label: 'رابط خلاصة RSS/Atom' },
        { key: 'channel', type: CH, label: 'روم النشر (اختياري)' },
        { key: 'role', type: RL, label: 'رتبة التنبيه (اختياري)' },
        { key: 'keywords', type: 'text', max: 300, label: 'فلتر كلمات مفتاحية (بفواصل — فاضي = انشر الكل)' },
        { key: 'template', type: 'textarea', max: 1000, label: 'قالب رسالة خاص بالخلاصة (اختياري)' },
        { key: 'enabled', type: 'bool', def: true, label: 'مفعّلة' },
      ],
    },
    {
      key: 'x_users', type: 'list', max: 20, label: 'حسابات X (تويتر)', addLabel: 'إضافة حساب', itemTitle: 'username',
      item: [
        hidden,
        { key: 'username', type: 'text', max: 60, label: 'اسم المستخدم (من غير @)' },
        { key: 'name', type: 'text', max: 60, label: 'اسم العرض (اختياري)' },
        { key: 'channel', type: CH, label: 'روم النشر (اختياري)' },
        { key: 'role', type: RL, label: 'رتبة التنبيه (اختياري)' },
        { key: 'keywords', type: 'text', max: 300, label: 'فلتر كلمات مفتاحية (بفواصل)' },
        { key: 'template', type: 'textarea', max: 1000, label: 'قالب رسالة خاص (اختياري)' },
        { key: 'enabled', type: 'bool', def: true, label: 'مفعّل' },
      ],
    },
    { key: 'x_mirrors', type: 'text', max: 500, def: 'https://hub.slarker.me, https://rsshub.woodland.cafe', label: 'مرايا RSSHub (متقدم — بفواصل)', hint: 'روابط المرايا العامة المتحقق منها. فاضي = الافتراضي المدمج في البوت.' },
  ],
};

SVC.roleshop = {
  cat: 'fun', icon: '🛒', title: 'متجر الرتب',
  desc: 'بيع رتب السيرفر بعملات الاقتصاد أو بـ InstaPay يدوي (طلب + إثبات + مراجعة وموافقة الإدارة)، مع رتب مؤقتة بتنتهي لوحدها.',
  note: 'مفيش أي بوابة دفع آلية: فلوس InstaPay بتتحرك من العضو لمالك السيرفر مباشرة على العنوان اللي تحت، والبوت بيتتبع الطلبات والمنح بس. إدارة العروض نفسها من البوت بأمر /roleshop-admin.',
  commands: ['/roleshop', '/roleshop-admin'],
  fields: [
    { key: 'enabled', type: 'bool', def: true, label: 'تفعيل متجر الرتب' },
    { key: 'instapay_address', type: 'text', max: 100, label: 'عنوان / رقم InstaPay الخاص بالسيرفر' },
    { key: 'instapay_name', type: 'text', max: 100, label: 'اسم صاحب حساب InstaPay (اختياري)' },
    { key: 'review_channel', type: CH, label: 'روم مراجعة طلبات InstaPay' },
    { key: 'staff_role_id', type: RL, label: 'رتبة فريق المتجر (الموافقة/الرفض)' },
    { key: 'log_channel', type: CH, label: 'روم سجل عمليات المتجر (اختياري)' },
    { key: 'max_pending_orders', type: 'number', min: 1, max: 10, def: 3, label: 'أقصى طلبات معلّقة للعضو الواحد' },
    { key: 'instructions', type: 'textarea', max: 1000, label: 'تعليمات دفع إضافية للمشتري (اختياري)' },
  ],
};

SVC.cards = {
  cat: 'fun', icon: '🃏', title: 'بطاقات M̷e̷G̷z̷',
  desc: 'تجميع كروت عربية (60 كارت في 5 مجموعات): سحبة مجانية ومدفوعة، مجموعة وأمنيات وتبادل آمن وحرق مكرر وإنجازات إكمال.',
  commands: ['/cards'],
  fields: [
    { key: 'free_roll_hours', type: 'number', min: 0, max: 168, def: 6, label: 'ساعات انتظار السحبة المجانية' },
    { key: 'paid_roll_cost', type: 'number', min: 0, max: 1000000, def: 150, label: 'سعر السحبة المدفوعة (عملات)' },
    { key: 'claim_window_seconds', type: 'number', min: 10, max: 3600, def: 120, label: 'مهلة استلام الكارت (ثوانٍ)' },
    { key: 'rarity_weight_common', type: 'number', min: 0, max: 1000, def: 70, label: 'وزن الكروت العادية' },
    { key: 'rarity_weight_rare', type: 'number', min: 0, max: 1000, def: 25, label: 'وزن الكروت النادرة' },
    { key: 'rarity_weight_legendary', type: 'number', min: 0, max: 1000, def: 5, label: 'وزن الكروت الأسطورية' },
    { key: 'burn_refund_common', type: 'number', min: 0, max: 100000, def: 10, label: 'استرداد حرق كارت عادي (عملات)' },
    { key: 'burn_refund_rare', type: 'number', min: 0, max: 100000, def: 35, label: 'استرداد حرق كارت نادر (عملات)' },
    { key: 'burn_refund_legendary', type: 'number', min: 0, max: 100000, def: 120, label: 'استرداد حرق كارت أسطوري (عملات)' },
    { key: 'wishlist_ping', type: 'bool', def: true, label: 'منشن أصحاب الأمنية عند ظهور كارت مطلوب' },
    { key: 'trade_enabled', type: 'bool', def: true, label: 'تفعيل التبادل' },
    { key: 'burn_enabled', type: 'bool', def: true, label: 'تفعيل حرق المكرر' },
    { key: 'milestone_announce', type: 'bool', def: true, label: 'إعلان إنجازات الإكمال في القناة' },
  ],
};

SVC.activity = {
  cat: 'server', icon: '📊', title: 'تتبّع النشاط',
  desc: 'تتبّع عميق لنشاط الصوت والرسائل (بbuckets كل ساعة)، ورتب نشاط تلقائية حسب النشاط في فترة متحركة. أوامر /mystats و /activity.',
  commands: ['/mystats', '/activity'],
  fields: [
    { key: 'enabled', type: 'bool', def: true, label: 'تفعيل تتبّع النشاط' },
    { key: 'count_deaf', type: 'bool', def: false, label: 'احتساب وقت الصامت سمعيًا (Deaf)' },
    { key: 'count_afk', type: 'bool', def: false, label: 'احتساب روم الـ AFK' },
    { key: 'ignore_channels', type: 'vchannels', label: 'قنوات صوتية مستثناة' },
    { key: 'ignore_roles', type: 'roles', label: 'رتب مستثناة من التتبّع' },
    { key: 'retention_days', type: 'number', min: 90, max: 3650, def: 90, label: 'الاحتفاظ بالبيانات (أيام)' },
    { key: 'sweep_seconds', type: 'number', min: 10, max: 3600, def: 60, label: 'فترة تجميع الجلسات (ثواني)' },
    { key: 'flush_seconds', type: 'number', min: 10, max: 3600, def: 60, label: 'فترة حفظ البيانات (ثواني)' },
    { key: 'statroles_enabled', type: 'bool', def: true, label: 'تفعيل رتب النشاط' },
    { key: 'statrole_sweep_minutes', type: 'number', min: 1, max: 1440, def: 15, label: 'فحص رتب النشاط كل (دقائق)' },
    {
      key: 'statroles', type: 'list', max: 25, label: 'قواعد رتب النشاط', addLabel: 'إضافة قاعدة', itemTitle: 'metric',
      item: [
        { key: 'metric', type: 'select', def: 'voice', label: 'المقياس', options: [['voice', 'ساعات صوت'], ['messages', 'رسائل']] },
        { key: 'threshold', type: 'number', min: 1, max: 1000000, def: 10, label: 'الحد (بالساعات لو صوت، وبالعدد لو رسائل)' },
        { key: 'window_days', type: 'number', min: 1, max: 365, def: 7, label: 'نافذة الأيام' },
        { key: 'role', type: RL, label: 'الرتبة الممنوحة' },
      ],
    },
  ],
};

// ---------- القيف أواي: حقول عامة + حدود موسّعة ----------
SVC.giveaways.fields.push(
  { key: 'forbidden_roles', type: 'roles', label: 'رتب ممنوعة من المشاركة (فاضي = مفيش منع)' },
  { key: 'min_account_days', type: 'number', min: 0, max: 3650, def: 0, label: 'الحد الأدنى لعمر الحساب للمشاركة (يوم — 0 = من غير حد)' },
  { key: 'button_label', type: 'text', max: 80, def: 'دخول / انسحاب', label: 'نص زر المشاركة الافتراضي' },
  { key: 'button_emoji', type: 'text', max: 16, def: '🎉', label: 'إيموجي زر المشاركة الافتراضي' },
);
{
  const sm = SVC.giveaways.fields.find((f) => f.key === 'start_msg');
  if (sm && !sm.vars.some(([k]) => k === 'participants')) sm.vars = [...sm.vars, ['participants', 'عدد المشاركين الحالي']];
  const act = SVC.giveaways.actions?.[0];
  if (act) {
    const fm = act.fields.find((f) => f.key === 'minutes'); if (fm) { fm.max = 525600; }
    const fw = act.fields.find((f) => f.key === 'winners'); if (fw) { fw.max = 100; }
    act.fields.push(
      { key: 'required_roles', type: 'roles', label: 'رتب مطلوبة (للسحب ده — فاضي = الإعداد العام)' },
      { key: 'forbidden_roles', type: 'roles', label: 'رتب ممنوعة (للسحب ده)' },
      { key: 'min_account_days', type: 'number', min: 0, max: 3650, def: 0, label: 'الحد الأدنى لعمر الحساب (يوم)' },
      { key: 'button_label', type: 'text', max: 80, label: 'نص زر المشاركة (اختياري)' },
      { key: 'button_emoji', type: 'text', max: 16, label: 'إيموجي زر المشاركة (اختياري)' },
    );
  }
}

// ---------- الرقابة التلقائية: تصيّد + لكل قاعدة إجراء + ريجكس + مرفقات + AI ----------
SVC.automod.fields.push(
  { key: 'phishing_on', type: 'bool', def: true, label: 'منع روابط التصيّد والنصب (قائمة عالمية محدّثة تلقائيًا)' },
  { key: 'phishing_action', type: 'select', def: 'delete', label: 'إجراء روابط التصيّد', options: ACTION4 },
  { key: 'phishing_allow_domains', type: 'textarea', max: 2000, label: 'دومينات موثوقة (تتجاوز قائمة التصيّد — دومين في كل سطر)' },
  { key: 'phishing_deny_domains', type: 'textarea', max: 2000, label: 'دومينات محظورة إضافية في هذا السيرفر (دومين في كل سطر)' },
  { key: 'links_action', type: 'select', def: 'delete', label: 'إجراء الروابط العامة', options: ACTION4 },
  { key: 'words_action', type: 'select', def: 'delete', label: 'إجراء الكلمات الممنوعة', options: ACTION4 },
  { key: 'invites_on', type: 'select', def: '', label: 'منع دعوات السيرفرات الأخرى', options: [['', 'افتراضي (ضمن منع الروابط)'], ['true', 'مفعّل'], ['false', 'معطّل']] },
  { key: 'invites_action', type: 'select', def: 'delete', label: 'إجراء الدعوات', options: ACTION4 },
  { key: 'invites_allow_own', type: 'bool', def: false, label: 'السماح بدعوات هذا السيرفر نفسه' },
  { key: 'mentions_action', type: 'select', def: 'delete', label: 'إجراء المنشنات الجماعية', options: ACTION4 },
  { key: 'emoji_action', type: 'select', def: 'delete', label: 'إجراء الإيموجي الكتير', options: ACTION4 },
  { key: 'caps_action', type: 'select', def: 'delete', label: 'إجراء الحروف الكبيرة', options: ACTION4 },
  { key: 'repeat_action', type: 'select', def: 'delete', label: 'إجراء الرسائل المكررة', options: ACTION4 },
  { key: 'spam_limit', type: 'number', min: 2, max: 50, def: 6, label: 'السبام: عدد الرسائل' },
  { key: 'spam_window_ms', type: 'number', min: 1000, max: 60000, def: 5000, label: 'السبام: النافذة (مللي ثانية)' },
  { key: 'spam_action', type: 'select', def: '', label: 'إجراء السبام', options: [['', 'افتراضي (تايم أوت دقيقة)'], ...ACTION4] },
  { key: 'regex_on', type: 'bool', def: false, label: 'فلتر التعبيرات النمطية (Regex) المخصص' },
  { key: 'regex_patterns', type: 'textarea', max: 5000, label: 'أنماط الريجكس المحظورة (نمط في كل سطر، حتى 25 نمط و200 حرف للنمط)' },
  { key: 'regex_action', type: 'select', def: 'delete', label: 'إجراء الريجكس', options: ACTION4 },
  { key: 'attach_on', type: 'bool', def: false, label: 'فلتر المرفقات (امتداد/نوع/حجم)' },
  { key: 'attach_blocked_extensions', type: 'text', max: 500, label: 'امتدادات محظورة (بفواصل — مثال: exe, bat, scr)' },
  { key: 'attach_blocked_mimes', type: 'text', max: 500, label: 'أنواع MIME محظورة (بفواصل — يدعم video/*)' },
  { key: 'attach_max_size_mb', type: 'number', min: 0, max: 500, def: 0, label: 'أقصى حجم ملف (MB — 0 = بلا حد)' },
  { key: 'attach_spam_limit', type: 'number', min: 2, max: 50, def: 5, label: 'سبام المرفقات: العدد' },
  { key: 'attach_spam_window_ms', type: 'number', min: 1000, max: 60000, def: 10000, label: 'سبام المرفقات: النافذة (مللي ثانية)' },
  { key: 'attach_action', type: 'select', def: 'delete', label: 'إجراء المرفقات', options: ACTION4 },
  { key: 'ai_on', type: 'bool', def: false, label: '🧠 الرقابة الذكية بالذكاء الاصطناعي (خطة MêGz 300)', hint: 'بيفهم معنى الرسالة مش كلمات بس: تنمّر وشتائم مقنّعة ونصب وإعلانات. ابدأ بوضع المراقبة أسبوع، راجع التنبيهات، وبعدين حوّل للتنفيذ.' },
  { key: 'ai_mode', type: 'select', def: 'monitor', label: 'وضع الرقابة الذكية', options: [['monitor', '👁️ مراقبة — تسجيل وتنبيه بس (الرسالة ما بتتحذفش)'], ['enforce', '⚡ تنفيذ — حذف/تحذير/تايم أوت تلقائيًا']], hint: 'المراقبة هي الافتراضي الآمن. الطرد والحظر عمرهم ما بيتنفذوا بالذكاء لوحده في أي وضع — محتاجين تأكيد مشرف بزر.' },
  { key: 'ai_sensitivity', type: 'select', def: 'medium', label: 'حساسية الرقابة الذكية', options: [['low', 'منخفضة — تدخّل أقل، للمخالفات الواضحة بس'], ['medium', 'متوسطة — متوازنة (الموصى بها)'], ['high', 'عالية — تدخّل أسرع، تنبيهات أكتر']] },
  { key: 'ai_cat_harassment', type: 'bool', def: true, label: 'فئة: تحرّش وتنمّر (إهانات موجهة لعضو)' },
  { key: 'ai_cat_hate', type: 'bool', def: true, label: 'فئة: خطاب كراهية' },
  { key: 'ai_cat_sexual', type: 'bool', def: true, label: 'فئة: محتوى جنسي صريح' },
  { key: 'ai_cat_violence', type: 'bool', def: true, label: 'فئة: عنف وتهديد' },
  { key: 'ai_cat_scams', type: 'bool', def: true, label: 'فئة: نصب واحتيال (نيترو/شدات/هدايا وهمية)' },
  { key: 'ai_cat_profanity', type: 'bool', def: true, label: 'فئة: شتائم وألفاظ بذيئة' },
  { key: 'ai_cat_ads', type: 'bool', def: true, label: 'فئة: إعلانات ودعاية لسيرفرات/منتجات' },
  { key: 'ai_custom_rules', type: 'textarea', max: 2100, label: 'قواعدك الخاصة بالعربي البسيط (قاعدة في كل سطر، حتى 10 قواعد)', hint: 'اكتبها زي ما بتكلم المشرفين، مثال: «ممنوع الكلام في السياسة والدين» — «ممنوع بيع الحسابات أو تبادلها هنا» — «ممنوع طلب شدات أو شحن من الأعضاء» — «الهزار الخفيف بين الأصحاب مسموح، الإهانة الجدية لأ». الذكاء بيطبّقها على معنى الرسالة.' },
  { key: 'ai_action', type: 'select', def: 'delete', label: 'إجراء التنفيذ التلقائي (في وضع التنفيذ)', options: [['delete', 'حذف الرسالة فقط'], ['warn', 'حذف + تحذير مسجّل'], ['timeout', 'حذف + تايم أوت'], ['alert', 'تنبيه المشرفين بس (من غير حذف)']], hint: 'مفيش طرد أو حظر تلقائي هنا بالعمد — دول تحت كإجراء مقترح بتأكيد مشرف.' },
  { key: 'ai_confirm_action', type: 'select', def: 'none', label: 'إجراء مقترح محتاج تأكيد مشرف (زر في التنبيه)', options: [['none', 'بدون — تنبيه بس'], ['kick', 'اقتراح طرد — مشرف يأكّد بالزر'], ['ban', 'اقتراح حظر — مشرف يأكّد بالزر']] },
  { key: 'ai_alert_channel', type: CH, label: 'روم تنبيهات الرقابة الذكية (ملخص المراقبة + أزرار التأكيد)', hint: 'فاضي = التنبيهات بتروح لسجل الإدارة المعتاد (من غير أزرار). اختار روم مشرفين خاص عشان الأزرار تشتغل.' },
  { key: 'ai_min_length', type: 'number', min: 1, max: 500, def: 12, label: 'أقل طول رسالة للفحص الذكي (حروف)' },
  { key: 'ai_cooldown_seconds', type: 'number', min: 3, max: 600, def: 20, label: 'الفاصل بين فحوصات نفس العضو (ثواني)' },
  { key: 'ai_max_per_hour', type: 'number', min: 1, max: 200, def: 10, label: 'حد الفحص الذكي للعضو في الساعة' },
  { key: 'ai_guild_max_per_hour', type: 'number', min: 1, max: 1000, def: 30, label: 'حد الفحص الذكي للسيرفر في الساعة (بيحمي حصة الذكاء)' },
  { key: 'ai_plan_gate', type: 'bool', def: true, label: 'قصر الرقابة الذكية على خطة MêGz 300', hint: 'اقفلها بس لو مالك المنصة قرر يفتحها لكل الخطط.' },
);

// ---------- بوابة التحقق: كابتشا + مهلة + رتب متعددة ----------
SVC.verify.fields.push(
  { key: 'captcha_mode', type: 'select', def: 'image', label: 'وضع الكابتشا', options: [['image', 'صورة (كود مشوّه)'], ['math', 'سؤال حسابي'], ['button', 'زرار فقط'], ['audio', 'صوتية (احتياطي صورة لو المقاطع مش جاهزة)']] },
  { key: 'captcha_length', type: 'number', min: 4, max: 8, def: 5, label: 'طول كود الكابتشا' },
  { key: 'captcha_ttl_seconds', type: 'number', min: 30, max: 600, def: 120, label: 'مهلة إجابة الكابتشا (ثوانٍ)' },
  { key: 'audio_captcha_enabled', type: 'bool', def: false, label: 'تفعيل الكابتشا الصوتية' },
  { key: 'verified_roles', type: 'roles', label: 'رتب إضافية عند نجاح التحقق' },
  { key: 'deadline_enabled', type: 'bool', def: false, label: 'تفعيل مهلة التحقق' },
  { key: 'deadline_minutes', type: 'number', min: 5, max: 43200, def: 1440, label: 'مهلة التحقق (دقائق)' },
  { key: 'deadline_action', type: 'select', def: 'kick', label: 'الإجراء عند انتهاء المهلة', options: [['kick', 'طرد'], ['ban', 'حظر']] },
  { key: 'reminder_minutes_before', type: 'number', min: 0, max: 10080, def: 60, label: 'التذكير الأول قبل الانتهاء (دقائق — 0 = إيقاف)' },
  { key: 'final_reminder_minutes_before', type: 'number', min: 0, max: 10080, def: 10, label: 'التذكير الأخير قبل الانتهاء (دقائق — 0 = إيقاف)' },
  { key: 'deadline_exempt_roles', type: 'roles', label: 'رتب معفاة من مهلة التحقق' },
);

// ---------- المستويات: ريأكشن XP + منحنيات + فلاتر صوت + متصدر ----------
SVC.levels.fields.push(
  { key: 'reaction_enabled', type: 'bool', def: false, label: 'تفعيل XP الريأكشن' },
  { key: 'reaction_give_xp', type: 'number', min: 0, max: 1000, def: 5, label: 'XP إضافة ريأكشن' },
  { key: 'reaction_receive_xp', type: 'number', min: 0, max: 1000, def: 5, label: 'XP استقبال ريأكشن' },
  { key: 'reaction_cooldown_seconds', type: 'number', min: 0, max: 3600, def: 60, label: 'كول داون الريأكشن (ثواني)' },
  { key: 'xp_curve', type: 'select', def: 'default', label: 'منحنى XP', options: [['default', 'افتراضي'], ['easy', 'سهل'], ['hard', 'صعب'], ['custom', 'مخصص']] },
  { key: 'xp_curve_mult', type: 'text', max: 10, def: '1', label: 'مضاعف المنحنى المخصص (0.1 – 10 — بيُستخدم مع «مخصص» بس)' },
  { key: 'level_cap', type: 'number', min: 0, max: 1000, def: 0, label: 'سقف المستوى (0 = بدون)' },
  { key: 'voice_min_members', type: 'number', min: 0, max: 50, def: 0, label: 'الحد الأدنى للأعضاء في الروم الصوتي لكسب XP' },
  { key: 'voice_exclude_muted', type: 'bool', def: false, label: 'استبعاد المُمَيَّتين (ميوت) من XP الصوت' },
  { key: 'voice_exclude_deafened', type: 'bool', def: true, label: 'استبعاد الديفن من XP الصوت' },
  { key: 'top_role', type: RL, label: 'رتبة صاحب المركز الأول (بتتنقل تلقائيًا)' },
  { key: 'highlights_enabled', type: 'bool', def: false, label: 'تفعيل رسالة نجوم الأسبوع' },
  { key: 'highlights_channel', type: CH, label: 'روم نجوم الأسبوع' },
);

// ---------- التذاكر: نسخ وخاص وإغلاق تلقائي وساعات دعم + حقول اللوحة ----------
SVC.tickets.fields.push(
  { key: 'transcript_format', type: 'select', def: 'both', label: 'صيغة نسخة الحوار', options: [['txt', 'نص TXT (حتى 500 رسالة)'], ['html', 'HTML (حتى 1000 رسالة)'], ['both', 'الاتنين']] },
  { key: 'dm_open', type: 'bool', def: true, label: 'رسالة خاصة عند فتح التذكرة' },
  msg('dm_open_msg', 'نص رسالة الفتح الخاصة (فاضي = الافتراضية)', [['user', 'منشن'], ['userName', 'الاسم'], ['serverName', 'السيرفر']]),
  { key: 'dm_close', type: 'bool', def: true, label: 'رسالة خاصة عند إغلاق التذكرة' },
  { key: 'dm_transcript_on_close', type: 'bool', def: true, label: 'إرسال نسخة الحوار لصاحب التذكرة عند الإغلاق' },
  { key: 'auto_close_hours', type: 'number', min: 0, max: 8760, def: 0, label: 'إغلاق تلقائي بعد خمول (ساعات — 0 = معطّل)' },
  { key: 'auto_close_warn_minutes', type: 'number', min: 1, max: 1440, def: 60, label: 'التحذير قبل الإغلاق التلقائي (دقائق)' },
  { key: 'processing_category', type: CAT, label: 'كاتيجوري «قيد المعالجة» عند الاستلام' },
  { key: 'support_enabled', type: 'bool', def: false, label: 'تفعيل ساعات الدعم', hint: 'بتتخزن مسطّحة هنا والبوت بيقرأها من كائن support_hours — انظر ملحوظة التكامل.' },
  { key: 'support_start', type: 'text', max: 5, def: '09:00', label: 'بداية ساعات الدعم (HH:MM)' },
  { key: 'support_end', type: 'text', max: 5, def: '17:00', label: 'نهاية ساعات الدعم (HH:MM)' },
  { key: 'support_timezone', type: 'text', max: 60, def: 'Africa/Cairo', label: 'المنطقة الزمنية لساعات الدعم' },
  { key: 'support_days', type: 'text', max: 30, def: '', label: 'أيام الدعم (أرقام بفواصل: 0=الأحد .. 6=السبت — فاضي = كل الأيام)' },
  { key: 'support_mode', type: 'select', def: 'notice', label: 'بره ساعات الدعم', options: [['notice', 'تنبيه فقط'], ['block', 'منع الفتح']] },
  { key: 'support_closed_message', type: 'text', max: 300, label: 'رسالة إضافية عند المنع بره الساعات' },
);
{
  const panels = SVC.tickets.fields.find((f) => f.key === 'panels');
  if (panels) panels.item.push(
    {
      key: 'questions', type: 'list', max: 5, label: 'أسئلة قبل فتح التذكرة (حتى 5)', addLabel: 'إضافة سؤال', itemTitle: 'q',
      item: [
        { key: 'q', type: 'text', max: 45, label: 'السؤال' },
        { key: 'style', type: 'select', def: 'paragraph', label: 'نوع الإجابة', options: [['paragraph', 'نص طويل'], ['short', 'نص قصير']] },
        { key: 'required', type: 'bool', def: true, label: 'مطلوب' },
        { key: 'placeholder', type: 'text', max: 100, label: 'النص التوضيحي' },
      ],
    },
    { key: 'auto_close_hours', type: 'number', min: 0, max: 8760, def: 0, label: 'إغلاق تلقائي خاص باللوحة (ساعات — 0 = العام)' },
    { key: 'auto_close_warn_minutes', type: 'number', min: 1, max: 1440, def: 60, label: 'تحذير الإغلاق الخاص باللوحة (دقائق)' },
    { key: 'processing_category', type: CAT, label: 'كاتيجوري قيد المعالجة للوحة' },
    { key: 'mode', type: 'select', def: 'channel', label: 'نوع التذكرة', options: [['channel', 'روم'], ['thread', 'ثريد خاص']] },
    { key: 'thread_channel', type: CH, label: 'روم إنشاء الثريدات (عند اختيار ثريد)' },
  );
}

// ---------- الاقتصاد: مطالبات وبنك وسرقة وكدح ----------
SVC.economy.fields.push(
  { key: 'weekly_min', type: 'number', min: 0, max: 100000000, def: 400, label: 'المكافأة الأسبوعية (من)' },
  { key: 'weekly_max', type: 'number', min: 0, max: 100000000, def: 700, label: 'المكافأة الأسبوعية (إلى)' },
  { key: 'monthly_min', type: 'number', min: 0, max: 100000000, def: 2000, label: 'المكافأة الشهرية (من)' },
  { key: 'monthly_max', type: 'number', min: 0, max: 100000000, def: 3500, label: 'المكافأة الشهرية (إلى)' },
  { key: 'streak_bonus_7', type: 'number', min: 0, max: 100000000, def: 500, label: 'مكافأة سلسلة ٧ أيام' },
  { key: 'streak_bonus_30', type: 'number', min: 0, max: 100000000, def: 2500, label: 'مكافأة سلسلة ٣٠ يوم' },
  { key: 'sellback_enabled', type: 'bool', def: true, label: 'تفعيل البيع الراجع' },
  { key: 'sellback_fraction', type: 'text', max: 10, def: '0.5', label: 'نسبة البيع الراجع (0 – 1)' },
  { key: 'mystery_min', type: 'number', min: 0, max: 100000000, def: 50, label: 'جوائز صندوق الغموض (من)' },
  { key: 'mystery_max', type: 'number', min: 0, max: 100000000, def: 900, label: 'جوائز صندوق الغموض (إلى)' },
  { key: 'mystery_item_chance', type: 'text', max: 10, def: '0.25', label: 'احتمال جائزة صنف من الصندوق (0 – 1)' },
  { key: 'bank_interest_enabled', type: 'bool', def: false, label: 'تفعيل فايدة البنك' },
  { key: 'bank_interest_daily_percent', type: 'text', max: 10, def: '0.1', label: 'فايدة البنك اليومية %' },
  { key: 'bank_interest_cap_percent', type: 'text', max: 10, def: '5', label: 'سقف فايدة البنك %' },
  { key: 'rob_enabled', type: 'bool', def: false, label: 'تفعيل السرقة (مقفولة افتراضيًا)' },
  { key: 'rob_cooldown_minutes', type: 'number', min: 0, max: 10080, def: 60, label: 'كولداون السرقة (دقائق)' },
  { key: 'rob_success_chance', type: 'text', max: 10, def: '0.4', label: 'احتمال نجاح السرقة (0 – 1)' },
  { key: 'rob_min_percent', type: 'number', min: 0, max: 100, def: 5, label: 'نسبة السرقة من محفظة الهدف (من %)' },
  { key: 'rob_max_percent', type: 'number', min: 0, max: 100, def: 15, label: 'نسبة السرقة من محفظة الهدف (إلى %)' },
  { key: 'rob_max_steal', type: 'number', min: 0, max: 100000000, def: 5000, label: 'أقصى مبلغ مسروق' },
  { key: 'rob_min_target', type: 'number', min: 0, max: 100000000, def: 200, label: 'أقل رصيد محفظة للهدف عشان يتسرق' },
  { key: 'rob_fine_min', type: 'number', min: 0, max: 100000000, def: 100, label: 'غرامة السرقة الفاشلة (من)' },
  { key: 'rob_fine_max', type: 'number', min: 0, max: 100000000, def: 300, label: 'غرامة السرقة الفاشلة (إلى)' },
  { key: 'search_min', type: 'number', min: 0, max: 100000000, def: 30, label: 'البحث: المكسب (من)' },
  { key: 'search_max', type: 'number', min: 0, max: 100000000, def: 120, label: 'البحث: المكسب (إلى)' },
  { key: 'search_cooldown_minutes', type: 'number', min: 0, max: 10080, def: 10, label: 'البحث: الكولداون (دقائق)' },
  { key: 'crime_min', type: 'number', min: 0, max: 100000000, def: 200, label: 'الجريمة: المكسب (من)' },
  { key: 'crime_max', type: 'number', min: 0, max: 100000000, def: 600, label: 'الجريمة: المكسب (إلى)' },
  { key: 'crime_fail_chance', type: 'text', max: 10, def: '0.4', label: 'الجريمة: احتمال الفشل (0 – 1)' },
  { key: 'crime_fine_min', type: 'number', min: 0, max: 100000000, def: 150, label: 'الجريمة: الغرامة (من)' },
  { key: 'crime_fine_max', type: 'number', min: 0, max: 100000000, def: 400, label: 'الجريمة: الغرامة (إلى)' },
  { key: 'crime_cooldown_minutes', type: 'number', min: 0, max: 10080, def: 60, label: 'الجريمة: الكولداون (دقائق)' },
  { key: 'fish_min', type: 'number', min: 0, max: 100000000, def: 40, label: 'الصيد بالصنارة: المكسب (من)' },
  { key: 'fish_max', type: 'number', min: 0, max: 100000000, def: 160, label: 'الصيد بالصنارة: المكسب (إلى)' },
  { key: 'fish_cooldown_minutes', type: 'number', min: 0, max: 10080, def: 15, label: 'الصيد بالصنارة: الكولداون (دقائق)' },
  { key: 'hunt_min', type: 'number', min: 0, max: 100000000, def: 60, label: 'صيد البر: المكسب (من)' },
  { key: 'hunt_max', type: 'number', min: 0, max: 100000000, def: 220, label: 'صيد البر: المكسب (إلى)' },
  { key: 'hunt_fail_chance', type: 'text', max: 10, def: '0.25', label: 'صيد البر: احتمال الفشل (0 – 1)' },
  { key: 'hunt_cooldown_minutes', type: 'number', min: 0, max: 10080, def: 20, label: 'صيد البر: الكولداون (دقائق)' },
);

// ---------- الحماية: حجر وذعر ومضاد تدمير موسّع وبوابة دخول ----------
SVC.protection.fields.push(
  { key: 'quarantine_role_id', type: RL, label: 'رتبة الحجر' },
  { key: 'quarantine_role_name', type: 'text', max: 100, def: '🔒 حجر MeGz', label: 'اسم رتبة الحجر' },
  { key: 'channels_create_limit', type: 'number', min: 0, max: 50, def: 0, label: 'حد إنشاء الرومات (مضاد التدمير)' },
  { key: 'channels_create_action', type: 'select', def: 'remove_admin', label: 'إجراء إنشاء الرومات', options: ACTIONS_EXT },
  { key: 'roles_create_limit', type: 'number', min: 0, max: 50, def: 0, label: 'حد إنشاء الرتب' },
  { key: 'roles_create_action', type: 'select', def: 'remove_admin', label: 'إجراء إنشاء الرتب', options: ACTIONS_EXT },
  { key: 'webhook_create_limit', type: 'number', min: 0, max: 50, def: 0, label: 'حد إنشاء الويبهوك' },
  { key: 'webhook_create_action', type: 'select', def: 'remove_admin', label: 'إجراء إنشاء الويبهوك', options: ACTIONS_EXT },
  { key: 'webhook_delete_limit', type: 'number', min: 0, max: 50, def: 0, label: 'حد حذف الويبهوك' },
  { key: 'webhook_delete_action', type: 'select', def: 'remove_admin', label: 'إجراء حذف الويبهوك', options: ACTIONS_EXT },
  { key: 'prune_limit', type: 'number', min: 0, max: 1000, def: 0, label: 'حد البرون (أعضاء في عملية واحدة)' },
  { key: 'prune_action', type: 'select', def: 'remove_admin', label: 'إجراء البرون الجماعي', options: ACTIONS_EXT },
  { key: 'antinuke_timeout_minutes', type: 'number', min: 1, max: 40320, def: 60, label: 'مدة التايم أوت الأساسية لمضاد التدمير (دقائق)' },
  { key: 'escalation_decay_hours', type: 'number', min: 1, max: 720, def: 24, label: 'مدة اضمحلال المخالفات (ساعات)' },
  { key: 'escalation_max_multiplier', type: 'number', min: 1, max: 100, def: 5, label: 'أقصى مضروب لتصعيد العقوبة' },
  { key: 'panic_restore_backup', type: 'bool', def: false, label: 'استرجاع أحدث نسخة احتياطية عند وضع الذعر' },
  { key: 'panic_incident_minutes', type: 'number', min: 1, max: 1440, def: 10, label: 'نافذة الحادثة لتنظيف ما صنعه المهاجم (دقائق)' },
  { key: 'joingate_enabled', type: 'bool', def: false, label: 'تفعيل بوابة الدخول' },
  { key: 'joingate_no_avatar', type: 'bool', def: false, label: 'منع الحسابات من غير صورة مخصصة' },
  { key: 'joingate_patterns', type: 'textarea', max: 1000, label: 'أنماط أسماء محظورة (سطر لكل نمط، أو /regex/)' },
  { key: 'joingate_action', type: 'select', def: 'flag', label: 'إجراء بوابة الدخول', options: [['flag', 'تنبيه بس'], ['kick', 'طرد'], ['quarantine', 'حجر']] },
  { key: 'raid_action', type: 'select', def: 'kick', label: 'إجراء الهجوم الجماعي للأعضاء الجداد', options: [['kick', 'طرد'], ['quarantine', 'حجر']] },
);

// ---------- الموسيقى: تشغيل تلقائي واستئناف وروم طلبات ----------
SVC.music.fields.push(
  { key: 'autoplay', type: 'bool', def: false, label: 'التشغيل التلقائي (اقتراحات عند انتهاء القائمة)' },
  { key: 'resume_auto', type: 'bool', def: false, label: 'استئناف الجلسة تلقائيًا بعد إعادة تشغيل البوت' },
  { key: 'request_channel_id', type: CH, label: 'روم طلبات الأغاني' },
  { key: 'request_delete', type: 'bool', def: true, label: 'حذف رسالة الطلب بعد تنفيذها' },
  { key: 'blocked_songs', type: 'textarea', max: 2000, label: '🚫 أغاني محظورة (سطر أو فاصلة لكل أغنية/رابط)', hint: 'بيتفحص عنوان المقطع ورابطه قبل التشغيل، وبيتطبق على الطلبات وقوائم التشغيل والتشغيل التلقائي.' },
  { key: 'blocked_artists', type: 'textarea', max: 2000, label: '🚫 فنانين محظورين (سطر أو فاصلة لكل فنان)', hint: 'بيتفحص اسم الفنان وعنوان المقطع.' },
  { key: 'blocked_words', type: 'textarea', max: 2000, label: '🚫 كلمات محظورة في العناوين (سطر أو فاصلة لكل كلمة)' },
);

// ---------- النسخ الاحتياطي: v2 ----------
SVC.backup.fields.push(
  { key: 'include_bans', type: 'bool', def: true, label: 'تضمين قائمة الحظر في النسخة' },
  { key: 'include_members', type: 'bool', def: true, label: 'تضمين كنيات ورتب الأعضاء' },
  { key: 'include_emojis', type: 'bool', def: true, label: 'تضمين الإيموجي المخصصة' },
  { key: 'member_cap', type: 'number', min: 0, max: 100000, def: 2000, label: 'أقصى عدد أعضاء في اللقطة' },
  { key: 'message_export_max', type: 'number', min: 1, max: 1000, def: 1000, label: 'أقصى رسائل في تصدير روم' },
  { key: 'restore_pace_ms', type: 'number', min: 0, max: 10000, def: 300, label: 'التهدئة بين عمليات الاستعادة (مللي ثانية)' },
  { key: 'restore_max_ops', type: 'number', min: 1, max: 5000, def: 300, label: 'أقصى عمليات في الاستعادة الكاملة' },
);

// ---------- المسابقة الدينية: مسابقات حيّة ----------
SVC.quiz.fields.push(
  { key: 'contest_enabled', type: 'bool', def: false, label: 'تفعيل المسابقات الحيّة' },
  { key: 'contest_channel', type: CH, label: 'روم المسابقات الحيّة (فاضي = نفس روم المسابقة اليومية)' },
  { key: 'contest_rounds', type: 'number', min: 1, max: 20, def: 5, label: 'عدد الجولات الافتراضي' },
  { key: 'contest_seconds', type: 'number', min: 10, max: 120, def: 30, label: 'ثواني الإجابة على كل سؤال' },
  { key: 'contest_min_players', type: 'number', min: 1, max: 50, def: 2, label: 'أقل عدد لاعبين لبدء المسابقة' },
  { key: 'contest_verse_every', type: 'number', min: 0, max: 10, def: 3, label: 'سؤال «أكمل الآية» كل كام جولة (0 = إيقاف)' },
  { key: 'contest_lobby_seconds', type: 'number', min: 10, max: 600, def: 60, label: 'ثواني الانتظار في اللوبي قبل البدء التلقائي' },
);

// ---------- الصلاة: تنبيه قبل الأذان + لون الكارت + حقول الجدول ----------
SVC.prayer.fields.push(
  { key: 'prealert_minutes', type: 'number', min: 0, max: 120, def: 0, label: 'التنبيه قبل الأذان (بالدقائق، 0 = إيقاف)' },
  { key: 'card_color', type: 'color', def: '#c9a227', label: 'لون كارت المواقيت' },
);
{
  const sch = SVC.prayer.fields.find((f) => f.key === 'schedules');
  if (sch) sch.item.push(
    { key: 'prealert_channel', type: CH, label: 'روم التنبيه قبل الأذان (فاضي = روم الجدول)' },
    { key: 'prealert_role', type: RL, label: 'رتبة منشن التنبيه قبل الأذان (فاضي = رتبة الجدول)' },
  );
}

// ---------- شات AI: موديلات وذاكرة وكريدت وخاص ----------
SVC.aichat.fields.push(
  { key: 'allowed_models', type: 'text', max: 500, label: 'الموديلات المسموحة للأعضاء (بفواصل — فاضي = قايمة Gemini المجانية الافتراضية)' },
  { key: 'model_costs', type: 'textarea', max: 1000, label: 'مضاعفات تكلفة الموديلات (JSON: اسم الموديل ← رقم)', hint: 'مثال: {"gemini-2.5-flash": 1, "gemini-2.5-flash-lite": 0.5}' },
  { key: 'memory_char_budget', type: 'number', min: 1000, max: 60000, def: 12000, label: 'ميزانية الذاكرة (حروف) قبل التلخيص' },
  { key: 'summary_keep_recent', type: 'number', min: 2, max: 50, def: 10, label: 'رسايل أخيرة تُحفظ حرفيًا بعد التلخيص' },
  { key: 'credits_enabled', type: 'bool', def: true, label: 'تفعيل الكريدت (عملات السيرفر)' },
  { key: 'cost_flat', type: 'number', min: 0, max: 100000, def: 5, label: 'تكلفة الرد (عملات — قبل مضاعف الموديل)' },
  { key: 'cost_per_1k_chars', type: 'number', min: 0, max: 100000, def: 0, label: 'التكلفة لكل 1000 حرف (بديل الثابت — 0 = استخدام الثابت)' },
  { key: 'free_daily_calls', type: 'number', min: 0, max: 1000, def: 3, label: 'ردود مجانية يوميًا لكل عضو' },
  { key: 'dm_enabled', type: 'bool', def: true, label: 'الرد في الخاص (DM)' },
  { key: 'dm_daily_limit', type: 'number', min: 0, max: 10000, def: 20, label: 'حد ردود الخاص يوميًا لكل عضو' },
);
{
  const mm = SVC.aichat.fields.find((f) => f.key === 'memory_messages');
  if (mm) { mm.max = 100; mm.def = 30; mm.label = 'طول الذاكرة (عدد الرسايل)'; }
}

// ---------- رومات الإحصائيات: العدّادات العامة ----------
SVC.stats.fields.push(
  { key: 'min_interval_minutes', type: 'number', min: 5, max: 60, def: 5, label: 'أقل فاصل بين إعادة التسمية (دقايق)' },
  { key: 'max_renames_per_sweep', type: 'number', min: 1, max: 100, def: 10, label: 'أقصى تحديثات في المسحة الواحدة' },
  { key: 'timezone', type: 'text', max: 60, def: 'Africa/Cairo', label: 'المنطقة الزمنية الافتراضية (لعدّادات التاريخ)' },
  {
    key: 'counters', type: 'list', max: 25, label: 'العدّادات العامة', addLabel: 'إضافة عدّاد', itemTitle: 'type',
    item: [
      hidden,
      { key: 'type', type: 'select', def: 'members', label: 'نوع العدّاد', options: [['members', 'كل الأعضاء'], ['humans', 'البشر'], ['bots', 'البوتات'], ['online', 'المتصلين'], ['idle', 'الخاملين'], ['dnd', 'عدم الإزعاج'], ['offline', 'غير المتصلين'], ['voice', 'في الصوت'], ['boosters', 'الداعمين'], ['boosts', 'عدد البوستات'], ['role', 'أعضاء رتبة'], ['channels', 'عدد الرومات'], ['goal', 'هدف'], ['date', 'التاريخ/الوقت']] },
      { key: 'channel_id', type: CH, label: 'الروم (اسمها هو اللي بيتغير)' },
      { key: 'template', type: 'text', max: 100, label: 'قالب الاسم', hint: 'متغيرات: {count} {goal} {remaining} {percent} {date} {time} — فاضي = القالب الافتراضي للنوع. عدّادات الحضور (متصل/خامل/عدم إزعاج/غير متصل) تقريبية من غير تفعيل Presence Intent من بوابة المطورين.' },
      { key: 'role_id', type: RL, label: 'الرتبة (لنوع «أعضاء رتبة» بس)' },
      { key: 'goal', type: 'number', min: 1, max: 10000000, def: 100, label: 'رقم الهدف (لنوع «هدف» بس)' },
      { key: 'of', type: 'select', def: 'members', label: 'بيعدّ إيه (لعدّاد الهدف بس)', options: [['members', 'كل الأعضاء'], ['humans', 'البشر'], ['bots', 'البوتات'], ['online', 'المتصلين'], ['idle', 'الخاملين'], ['dnd', 'عدم الإزعاج'], ['offline', 'غير المتصلين'], ['voice', 'في الصوت'], ['boosters', 'الداعمين'], ['boosts', 'عدد البوستات'], ['role', 'أعضاء رتبة'], ['channels', 'عدد الرومات']] },
      { key: 'timezone', type: 'text', max: 60, def: 'Africa/Cairo', label: 'المنطقة الزمنية (لعدّاد التاريخ بس)' },
      { key: 'enabled', type: 'bool', def: true, label: 'مفعّل' },
    ],
  },
);

// ---------- فويس أونلاين: اتدمجت في رومات الإحصائيات (stats) ----------
// مراكز عدّاد المتواجدين في الصوت بقت جزء من خدمة stats (كانت خدمة voiceonline لوحدها قبل الدمج).
// البوت بيقرأ hubs من إعدادات stats، وبيقع على إعدادات voiceonline القديمة لو stats فاضية (توافق خلفي).
SVC.stats.fields.push({
  key: 'hubs', type: 'list', max: 5, label: 'مراكز فويس أونلاين (المتواجدين في الصوت)', addLabel: 'إنشاء مركز', itemTitle: 'name',
  item: [
    hidden,
    { key: 'name', type: 'text', max: 60, label: 'اسم المركز' },
    { key: 'channel', type: VC, label: 'روم العرض' },
    { key: 'template', type: 'text', max: 60, def: '🔊 متواجدين: {count}', label: 'اسم الروم', hint: '{count} = العدد' },
    { key: 'ignore_channels', type: 'vchannels', label: 'رومات مستثناة من العدّ' },
    { key: 'ignore_bots', type: 'bool', def: true, label: 'تجاهل البوتات' },
  ],
});

// ---------- ريأكشن رولز: أوضاع اللوحات + حد اللوحات ----------
{
  const panels = SVC.reactionroles.fields.find((f) => f.key === 'panels');
  if (panels) {
    panels.max = 25;
    panels.item.push(
      { key: 'mode', type: 'select', def: 'toggle', label: 'وضع اللوحة', options: [['toggle', 'تبديل (افتراضي)'], ['verify', 'تحقق'], ['reversed', 'معكوس'], ['binding', 'واحدة بس (حصرية)'], ['drop', 'إسقاط محدود العدد']] },
      { key: 'drop_limit', type: 'number', min: 0, max: 100000, def: 0, label: 'حد الإسقاط (لوضع الإسقاط بس)' },
      { key: 'style', type: 'select', def: 'buttons', label: 'شكل اللوحة', options: [['buttons', 'أزرار'], ['reaction', 'ريأكشن']] },
    );
  }
  SVC.reactionroles.fields.push(
    { key: 'rr_max_panels', type: 'number', min: 1, max: 100, def: 25, label: 'أقصى عدد لوحات' },
  );
}

// ---------- الأوامر المخصصة: تفعيل إجراءات القوالب ----------
{
  const cmds = SVC.customcmds.fields.find((f) => f.key === 'commands');
  if (cmds) {
    cmds.item.push(
      { key: 'actions_enabled', type: 'bool', def: false, label: 'تفعيل الإجراءات (رتب/إرسال)', hint: 'مفتاح أمان: من غيره أكشنز القالب {give_role}/{remove_role}/{send} بتتجاهل تمامًا، وحتى معاه المنفّذ لازم يكون معاه صلاحية إدارة السيرفر.' },
    );
    const resp = cmds.item.find((f) => f.key === 'response');
    if (resp) resp.hint = 'متغيرات: [user] [userName] [serverName] [memberCount] — ويدعم قوالب TagScript: {if} {choose:} {rand:} {math:} {count} {var:} وغيرها (الأمر /customcmd help في ديسكورد فيه الشرح الكامل). لو الرد فيه أي بلوك بيبقى الرد كله قالب واحد.';
  }
}

// ---------- الموجة الثانية: تحقق الويب + تعميق الدعوات ----------
SVC.verify.fields.push(
  { key: 'web_enabled', type: 'bool', def: false, label: 'تفعيل التحقق عبر الويب (فحص VPN/حساب بديل)' },
  { key: 'web_score_threshold', type: 'number', min: 1, max: 100, def: 50, label: 'حد درجة الخطورة (أقل منه = قبول تلقائي)' },
  { key: 'web_token_ttl_minutes', type: 'number', min: 5, max: 120, def: 15, label: 'صلاحية رابط التحقق بالدقائق' },
  { key: 'web_review_channel', type: CH, label: 'روم المراجعة اليدوية (اختياري، الافتراضي روم السجل)' },
);

// ---------- بوابة التحقق: حجب كل الرومات عن غير المتحققين ----------
SVC.verify.fields.push(
  { key: 'gate_mode', type: 'bool', def: false, label: 'وضع البوابة: حجب كل الرومات لحد التحقق', hint: 'العضو الجديد بياخد رتبة «غير متحقق» ومش هيشوف أي روم غير روم التحقق لحد ما يتحقق. لازم تحدد رتبة «غير متحقق» ورتبة المتحقق وروم التحقق، وبعد الحفظ تدوس «تجهيز صلاحيات البوابة» تحت — ولو كنت جهّزتها قبل كده، دوس التجهيز تاني بعد أي تحديث وهيتظبط تلقائيًا. الأعضاء الحاليين ومالك السيرفر والإداريين مش بيتأثروا.' },
);
SVC.verify.actions = [
  { key: 'verify_gate_setup', label: '🔒 تجهيز صلاحيات البوابة', note: 'احفظ الإعدادات الأول (وضع البوابة مفعّل + رتبة غير متحقق + رتبة المتحقق + روم التحقق). البوت هيظبط صلاحيات كل الرومات: روم التحقق هيتفتح لغير المتحققين بس ويتقفل عن @everyone، وكل الرومات العامة هتتقفل عن @everyone نفسها وتتفتح برتبة المتحقق بس (الرومات الخاصة أصلًا هتفضل زي ما هي). لو كنت جهّزت البوابة قبل كده، التجهيز ده هيحدّثه تلقائيًا: هيرجّع الصلاحيات الأصلية الأول وبعدين يطبّق الجديد. البوت محتاج Manage Channels و Manage Roles — لو ناقصه حاجة هيوقف ويقولك السبب من غير ما يغيّر حاجة.', fields: [] },
  { key: 'verify_gate_teardown', label: '↩️ إلغاء تجهيز البوابة', note: 'بيرجع صلاحيات كل الرومات زي ما كانت قبل التجهيز بالظبط (من اللقطة المحفوظة وقت التجهيز).', fields: [] },
];
SVC.invitetracker.commands = ['/invites', '/invite-leaderboard', '/inviter', '/invitecontest', '/invites-export', '/invites-bonus'];
SVC.invitetracker.fields.push(
  { key: 'fake_account_days', type: 'number', min: 0, max: 365, def: 7, label: 'حساب أصغر من كام يوم يتصنف وهمي' },
  { key: 'fake_leave_hours', type: 'number', min: 0, max: 720, def: 24, label: 'الخروج قبل كام ساعة يتصنف وهمي' },
  { key: 'fake_rejoin_count', type: 'number', min: 2, max: 20, def: 3, label: 'عدد مرات إعادة الدخول لتصنيف الزراعة' },
  { key: 'fake_rejoin_days', type: 'number', min: 1, max: 30, def: 7, label: 'نافذة إعادة الدخول بالأيام' },
);

// ---------- الإشراف: مسح مفلتر + تطهير تلقائي ----------
SVC.moderation.fields.push(
  { key: 'purge_scan_limit', type: 'number', min: 50, max: 2000, def: 500, label: 'حد فحص الرسائل عند المسح المفلتر' },
  { key: 'purge_old_individual_cap', type: 'number', min: 0, max: 100, def: 20, label: 'حد المسح الفردي للرسائل الأقدم من 14 يوم' },
  { key: 'autopurge_enabled', type: 'bool', def: true, label: 'تفعيل التطهير التلقائي', hint: 'قواعد التطهير لكل روم بتتظبط من البوت بأمر /autopurge — هنا المفتاح العام وحد الأمان بس.' },
  { key: 'autopurge_max_per_run', type: 'number', min: 10, max: 1000, def: 200, label: 'أقصى رسائل تُمسح في كل تشغيلة تطهير تلقائي' },
);

// ---------- الموجة الثانية: أحداث + هايلايتس + تذكيرات موسّعة + أدوات الطاقم والأدلة ----------
SVC.events = {
  cat: 'messages', icon: '📅', title: 'الأحداث',
  desc: 'أحداث بـ RSVP زي Apollo: /event create بينشر أمبد بأزرار حاضر/ربما/مش جاي، مع سعة وقائمة انتظار وترقية تلقائية وتذكير قبل البدء. مقفولة افتراضيًا.',
  note: 'الحدث بيتنشر في الروم اللي اختاره المضيف من الأمر. التكرار الأسبوعي بيولّد نسخة جديدة بـ RSVP من الصفر. التذكير بيتبعت خاص للحاضرين وقائمة الانتظار مرة واحدة قبل البدء.',
  commands: ['/event create', '/event list', '/event cancel', '/event end'],
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل الأحداث' },
    { key: 'default_reminder_minutes', type: 'number', min: 0, max: 1440, def: 30, label: 'التذكير الافتراضي قبل البدء (دقيقة)' },
    { key: 'announcement_channel', type: CH, label: 'روم الإعلانات الافتراضي (احتياطي — الأمر بيختار الروم)' },
    { key: 'host_roles', type: 'roles', label: 'رتب المضيفين (تقدر تنهي/تلغي أي حدث)' },
    { key: 'default_capacity', type: 'number', min: 0, max: 1000, def: 0, label: 'السعة الافتراضية (0 = بلا حدود)' },
  ],
};
SVC.highlights = {
  cat: 'messages', icon: '🔔', title: 'الهايلايتس',
  desc: 'العضو يتابع كلمات بـ /highlight add وأي رسالة فيها كلمته توصله تنبيه في الخاص (أو منشن لو الخاص مقفول). مقفولة افتراضيًا.',
  note: 'الكلمات اللاتينية بتتطابق على حدود الكلمة، والعربي والجُمل بتتطابق جزئيًا بعد التطبيع. حد أقصى للكلمات لكل عضو، وتنبيه واحد لكل عضو+كلمة كل فترة التحديد.',
  commands: ['/highlight add', '/highlight remove', '/highlight list'],
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل الهايلايتس' },
    { key: 'max_keywords', type: 'number', min: 1, max: 50, def: 10, label: 'أقصى كلمات لكل عضو' },
    { key: 'rate_limit_minutes', type: 'number', min: 1, max: 120, def: 10, label: 'أقل فترة بين تنبيهين لنفس الكلمة (دقيقة)' },
    { key: 'min_account_days', type: 'number', min: 0, max: 365, def: 0, label: 'تجاهل رسائل الحسابات أحدث من (يوم) — 0 = الكل' },
    { key: 'dm_fallback_channel', type: 'bool', def: true, label: 'منشن في الروم لو الخاص مقفول' },
    { key: 'blocklist', type: 'list', max: 50, label: 'كلمات محظورة (أي رسالة فيها كلمة منها متعملش تنبيهات)', addLabel: 'إضافة كلمة', itemTitle: 'word', item: [hidden, { key: 'word', type: 'text', max: 60, label: 'الكلمة' }] },
  ],
};
SVC.reminders.commands = ['/remind add', '/remind list', '/remind cancel', '/remind edit', '/remind tz', '/todo add', '/todo list', '/todo done', '/todo clear'];
SVC.reminders.fields.push(
  { key: 'allow_remind_others', type: 'bool', def: false, label: 'السماح بتذكير عضو/رتبة تانية' },
  { key: 'default_tz', type: 'text', max: 60, def: 'Africa/Cairo', label: 'المنطقة الزمنية الافتراضية' },
  { key: 'max_per_user', type: 'number', min: 1, max: 50, def: 10, label: 'أقصى تذكيرات نشطة لكل عضو' },
);
SVC.tickets.fields.push(
  { key: 'public_transcripts_enabled', type: 'bool', def: false, label: 'روابط نسخ عامة عند إغلاق التذكرة (برابط سري مؤقت)' },
  { key: 'transcript_expire_days', type: 'number', min: 0, max: 365, def: 30, label: 'انتهاء رابط النسخة العامة (أيام — 0 = بلا انتهاء)' },
);
SVC.moderation.fields.push(
  { key: 'massban_max', type: 'number', min: 1, max: 100, def: 25, label: 'أقصى عدد في الحظر الجماعي /massban' },
  { key: 'undelete_enabled', type: 'bool', def: true, label: 'استرجاع محتوى الرسائل المحذوفة في السجل (نص فقط)' },
  { key: 'undelete_cache_size', type: 'number', min: 10, max: 2000, def: 200, label: 'حجم كاش الرسائل لكل روم' },
  { key: 'undelete_ttl_minutes', type: 'number', min: 1, max: 1440, def: 30, label: 'مدة بقاء الرسالة في الكاش (دقائق)' },
  { key: 'undelete_persist', type: 'bool', def: false, label: 'حفظ الرسائل المحذوفة في قاعدة البيانات' },
  { key: 'deleted_retention_hours', type: 'number', min: 1, max: 720, def: 24, label: 'مدة الاحتفاظ بالرسائل المحذوفة المحفوظة (ساعات)' },
  { key: 'persist_roles_enabled', type: 'bool', def: false, label: 'ثبات الرتب: استرجاع رتب العضو وكنيته عند رجوعه' },
  { key: 'persist_skip_admin_roles', type: 'bool', def: true, label: 'تخطي الرتب الإدارية عند الاسترجاع' },
  { key: 'persist_restore_mute', type: 'bool', def: true, label: 'استرجاع مدة الكتم المتبقية عند الرجوع' },
);

// ---------- الموجة الثانية: السمعة + المهام + الشراكة الاقتصادية ----------
SVC.reputation = {
  cat: 'fun', icon: '⭐', title: 'السمعة',
  desc: 'نقاط سمعة بين الأعضاء بـ /rep give، وكشف شكر تلقائي في الشات (شكرًا/thanks + منشن)، ولوحة متصدرين وكارت عام /globalprofile بيجمع سمعتك عبر السيرفرات (عرض بس — مفيش دمج اقتصادات).',
  note: 'الكولداون والحد اليومي مشتركين بين المنح اليدوي ومنح الشكر عشان مفيش فارم. الكارت العام قراءة فقط.',
  commands: ['/rep give', '/rep profile', '/rep top', '/globalprofile'],
  fields: [
    { key: 'enabled', type: 'bool', def: true, label: 'تفعيل الخدمة' },
    { key: 'cooldown_hours', type: 'number', min: 1, max: 168, def: 12, label: 'كولداون منح السمعة (ساعات)' },
    { key: 'thanks_detection', type: 'bool', def: true, label: 'منح سمعة تلقائيًا عند الشكر في الشات' },
    { key: 'thanks_cooldown_hours', type: 'number', min: 1, max: 168, def: 12, label: 'كولداون منح الشكر (ساعات)' },
    { key: 'daily_cap', type: 'number', min: 0, max: 50, def: 3, label: 'الحد اليومي للمنح لكل عضو (0 = بلا حد)' },
    { key: 'points_per_rep', type: 'number', min: 1, max: 100, def: 1, label: 'نقاط السمعة في المنحة الواحدة' },
    { key: 'log_channel', type: CH, label: 'روم سجل السمعة' },
    { key: 'global_card_enabled', type: 'bool', def: true, label: 'تفعيل الكارت العام /globalprofile' },
  ],
};
SVC.quests = {
  cat: 'fun', icon: '🗺️', title: 'المهام',
  desc: 'مهام يومية وأسبوعية مولّدة من نشاط العضو الحقيقي (رسائل/صوت/ألعاب/منح سمعة) بمكافآت عملات و XP وسلسلة إكمال يومية.',
  note: 'تقدم الرسائل والصوت بييجي من خدمة تتبع النشاط — لو مقفولة في السيرفر، مهام النوعين دول بتفضل عند الصفر. مكافأة المهمة بتتاخد مرة واحدة بس.',
  commands: ['/quests'],
  fields: [
    { key: 'enabled', type: 'bool', def: true, label: 'تفعيل الخدمة' },
    { key: 'daily_count', type: 'number', min: 1, max: 4, def: 3, label: 'عدد المهام اليومية' },
    { key: 'weekly_count', type: 'number', min: 1, max: 4, def: 3, label: 'عدد المهام الأسبوعية' },
    { key: 'streak_enabled', type: 'bool', def: true, label: 'علاوة سلسلة إكمال المهام اليومية' },
    { key: 'streak_bonus_coins', type: 'number', min: 0, max: 100000, def: 100, label: 'علاوة السلسلة (عملات عند إكمال كل مهام اليوم)' },
    { key: 'announce_channel', type: CH, label: 'روم إعلانات المهام (احتياطي)' },
  ],
};
SVC.economy.fields.push(
  { key: 'partner_enabled', type: 'bool', def: true, label: 'تفعيل الشراكة الاقتصادية (/partner)' },
  { key: 'partner_ring_cost', type: 'number', min: 0, max: 1000000, def: 1000, label: 'تكلفة خاتم الشراكة بالعملات (لو مفيش صنف خاتم)' },
  { key: 'partner_ring_item_id', type: 'number', min: 0, max: 999999999, def: 0, label: 'رقم صنف الخاتم في متجر الاقتصاد (0 = استخدام تكلفة العملات)' },
  { key: 'partner_daily_bonus', type: 'number', min: 0, max: 100000, def: 150, label: 'العلاوة اليومية المشتركة لكل شريك' },
  { key: 'partner_divorce_cooldown_hours', type: 'number', min: 0, max: 720, def: 24, label: 'كولداون ما بعد إنهاء الشراكة (ساعات)' },
  { key: 'partner_proposal_hours', type: 'number', min: 1, max: 168, def: 24, label: 'مهلة قبول عرض الشراكة (ساعات)' },
);

// ---------- الموجة الثانية: ساوندبورد + برستيج + رتب انضمام + ألياسات ----------
SVC.soundboard = {
  cat: 'fun', icon: '🔊', title: 'لوحة الأصوات',
  desc: 'مقاطع صوتية قصيرة بتتشغل في الروم الصوتي بـ /soundboard play. الإدارة بتعرّف المقاطع (رابط أو ملف محلي في مجلد البوت) والبوت بيشغّلها بكولداون وحد مدة.',
  note: 'مفيش رفع ملفات من الداشبورد: الملفات المحلية بتتوصل لجهاز البوت زي باقي الملفات (مثال: sounds/laugh.mp3). المقاطع من روابط https بتتشغل مباشرة.',
  commands: ['/soundboard list', '/soundboard play'],
  fields: [
    { key: 'cooldown_seconds', type: 'number', min: 0, max: 120, def: 15, label: 'الكولداون بين التشغيلات (ثوانٍ)' },
    { key: 'max_seconds', type: 'number', min: 5, max: 120, def: 30, label: 'أقصى مدة للمقطع (ثوانٍ)' },
    { key: 'clips', type: 'list', max: 50, label: 'المقاطع', addLabel: 'إضافة مقطع', itemTitle: 'name', item: [hidden, { key: 'name', type: 'text', max: 40, label: 'اسم المقطع' }, { key: 'source', type: 'text', max: 500, label: 'المصدر (رابط https أو مسار ملف محلي)' }] },
  ],
};
SVC.levels.fields.push(
  { key: 'prestige_enabled', type: 'bool', def: false, label: 'تفعيل البرستيج (/prestige)' },
  { key: 'prestige_min_level', type: 'number', min: 1, max: 500, def: 50, label: 'أقل مستوى للبرستيج' },
  { key: 'prestige_xp_mult_step', type: 'text', max: 10, def: '0.1', label: 'مضاعف XP لكل برستيج (0.1 = +10%)' },
  { key: 'prestige_max_count', type: 'number', min: 0, max: 50, def: 10, label: 'أقصى عدد مرات البرستيج (0 = بلا حد عملي)' },
);
SVC.fun.fields.push(
  { key: 'joinroles', type: 'list', max: 25, label: 'رتب الانضمام الذاتي (/joinrole)', addLabel: 'إضافة رتبة', itemTitle: 'label', item: [hidden, { key: 'role', type: RL, label: 'الرتبة', safe: true }, { key: 'label', type: 'text', max: 40, label: 'الاسم المعروض' }, { key: 'emoji', type: 'text', max: 8, label: 'إيموجي (اختياري)' }] },
);
{
  const cmds = SVC.customcmds.fields.find((f) => f.key === 'commands');
  // الألياسات قائمة مستقلة على مستوى الخدمة
  SVC.customcmds.fields.push(
    { key: 'aliases', type: 'list', max: 50, label: 'ألياسات الأوامر (بريفكس)', addLabel: 'إضافة ألياس', itemTitle: 'alias', item: [hidden, { key: 'alias', type: 'text', max: 40, label: 'الألياس (من غير البريفكس)' }, { key: 'command', type: 'text', max: 40, label: 'اسم الأمر المخصص الهدف' }] },
  );
}

// ---------- الموجة الثانية: رومات مؤقتة + عدّ + ترحيب حر ----------
SVC.tempvoice.fields.push(
  { key: 'panel_channel', type: CH, label: 'روم اللوحة المركزية', hint: 'لوحة ثابتة بأزرار تحكم — أي مالك روم مؤقت يتحكم في رومه منها. النشر بأمر /tempvoice panel.' },
);
{
  const hubs = SVC.tempvoice.fields.find((f) => f.key === 'hubs');
  if (hubs) hubs.item.push(
    { key: 'status', type: 'text', max: 500, def: '', label: 'حالة الروم الافتراضية' },
    { key: 'bitrate', type: 'number', min: 0, max: 384000, def: 0, label: 'جودة الصوت الافتراضية (0 = افتراضي ديسكورد)' },
  );
}
SVC.chatgames.commands = ['/counting top', '/counting status'];
SVC.chatgames.fields.push(
  { key: 'counting_channels', type: 'list', max: 10, label: 'رومات العدّ', addLabel: 'إضافة روم عدّ', itemTitle: 'channel', item: [{ key: 'channel', type: CH, label: 'الروم' }, { key: 'mode', type: 'select', def: 'decimal', label: 'نظام العدّ', options: [['decimal', 'عشري'], ['binary', 'ثنائي (Binary)'], ['roman', 'روماني (Roman)'], ['hex', 'ست عشري (Hex)']] }] },
  { key: 'counting_points_per', type: 'number', min: 0, max: 100, def: 1, label: 'نقاط لكل عدّ صح (0 = من غير نقاط)' },
  { key: 'counting_milestones', type: 'list', max: 20, label: 'مكافآت عند أرقام معينة', addLabel: 'إضافة مكافأة', itemTitle: 'at', item: [{ key: 'at', type: 'number', min: 1, max: 999999999, label: 'عند الرقم' }, { key: 'coins', type: 'number', min: 1, max: 1000000, label: 'عملات المكافأة' }] },
  { key: 'counting_progress_every', type: 'number', min: 0, max: 10000, def: 50, label: 'رسالة تقدم كل كام رقم (0 = مقفول)' },
  { key: 'counting_champion_role', type: RL, label: 'رتبة بطل العدّ الشهري' },
  { key: 'counting_champion_announce', type: 'bool', def: true, label: 'إعلان البطل في أول روم عدّ' },
);
SVC.welcome.fields.push(
  { key: 'auto_delete_minutes', type: 'number', min: 0, max: 10080, def: 0, label: 'حذف رسالة الترحيب بعد (دقائق، 0 = مقفول)' },
  { key: 'leave_auto_delete_minutes', type: 'number', min: 0, max: 10080, def: 0, label: 'حذف رسالة المغادرة بعد (دقائق، 0 = مقفول)' },
  { key: 'card_free_enabled', type: 'bool', def: false, label: 'استخدام محرر الكارت الحر بدل القالب', hint: 'بيحتاج «إرسال صورة ترحيب» مفعّلة. المتغير {memberNumber} = رقم العضو التراكمي (مش بيقل مع المغادرة). معاينة الداشبورد للقوالب بس — رسم البوت هو المرجع.' },
  { key: 'card_bg_mode', type: 'select', def: 'gradient', label: 'خلفية الكارت الحر', options: [['gradient', 'تدرّج لونين'], ['color', 'لون واحد'], ['image', 'صورة الخلفية المضبوطة فوق']] },
  { key: 'card_bg_color', type: 'color', def: '#12082e', label: 'لون الخلفية 1' },
  { key: 'card_bg_color2', type: 'color', def: '#2a1470', label: 'لون الخلفية 2 (للتدرّج)' },
  { key: 'card_title', type: 'text', max: 120, def: 'أهلاً بك في {serverName}', label: 'عنوان الكارت الحر' },
  { key: 'card_subtitle', type: 'text', max: 200, def: 'أنت العضو رقم {memberNumber}', label: 'النص الفرعي للكارت الحر' },
  { key: 'card_avatar_shape', type: 'select', def: 'circle', label: 'شكل الأفاتار', options: [['circle', 'دائرة'], ['square', 'مربع']] },
  { key: 'card_accent_color', type: 'color', def: '#7c5cff', label: 'اللون المميز (الاسم والإطار)' },
  { key: 'card_text_color', type: 'color', def: '#ffffff', label: 'لون النص' },
  { key: 'card_border', type: 'bool', def: true, label: 'إطار حول الكارت' },
  { key: 'card_text_position', type: 'select', def: 'center', label: 'موضع النص', options: [['center', 'في النص'], ['top', 'فوق'], ['bottom', 'تحت'], ['left', 'شمال'], ['right', 'يمين']] },
  { key: 'card_show_avatar', type: 'bool', def: true, label: 'إظهار الأفاتار' },
);

// ---------- مضاد التدمير الموسّع (22 نوع) + مضاد الهجوم + النسخ العميق ----------
// مضاد التدمير مجاني؛ بوابة الدخول والهجوم الجماعي Go+؛ الاستعادة العميقة Prime+.
{
  const NUKE_RULES = [
    ['kicks', 'طرد الأعضاء'], ['unbans', 'فك حظر الأعضاء'], ['emojis_create', 'إنشاء إيموجي'],
    ['stickers', 'حذف ستيكر'], ['stickers_create', 'إنشاء ستيكر'], ['channels_update', 'تعديل الرومات وصلاحياتها'],
    ['roles_update', 'تصعيد صلاحيات الرتب'], ['member_roles', 'منح رتب خطرة'], ['guild_update', 'تعديل إعدادات السيرفر'],
    ['invites_delete', 'حذف الدعوات'], ['bot_add', 'إضافة بوتات'],
  ];
  const ALL_RULES = [['roles', 'حذف الرتب'], ['channels', 'حذف الرومات'], ['channels_create', 'إنشاء الرومات'], ['roles_create', 'إنشاء الرتب'], ['webhook_create', 'إنشاء ويبهوك'], ['webhook_delete', 'حذف ويبهوك'], ['prune', 'البرون'], ['bans', 'حظر الأعضاء'], ['emojis', 'حذف إيموجي'], ['timeouts', 'التايم أوت'], ['noadmin', 'حماية Administrator'], ...NUKE_RULES];
  const ACT = [...ACTIONS_EXT, ['strip_roles', 'تجريد كل رتب الفاعل']];
  SVC.protection.fields.push(
    { key: 'whitelist_roles', type: 'roles', label: 'رتب موثوقة (قائمة بيضاء بالرتبة)', hint: 'أي عضو معاه رتبة من دول مضاد التدمير مش هيعاقبه.' },
    { key: 'antinuke_undo', type: 'bool', def: true, label: 'التراجع عن الفعل عند تجاوز الحد', hint: 'إعادة إنشاء الروم/الرتبة المحذوفة، فك الحظر الجماعي، حذف ما أنشأه المهاجم، إلغاء منح الرتب الخطرة... لو الفعل قابل للعكس.' },
  );
  for (const [key, label] of NUKE_RULES) {
    SVC.protection.fields.push(
      { key: `${key}_limit`, type: 'number', min: 0, max: 50, def: 0, label: `مضاد التدمير — ${label}: الحد المسموح (0 = معطّل)` },
      { key: `${key}_action`, type: 'select', def: 'remove_admin', label: `مضاد التدمير — ${label}: الإجراء`, options: ACT },
    );
  }
  for (const [key, label] of ALL_RULES) {
    SVC.protection.fields.push(
      { key: `${key}_window_minutes`, type: 'number', min: 0, max: 10080, def: 0, label: `نافذة «${label}» بالدقائق (0 = النافذة العامة)`, hint: 'الحد بيتحسب خلال النافذة دي لكل منفّذ لوحده.' },
    );
  }
  const raidAction = SVC.protection.fields.find((f) => f.key === 'raid_action');
  if (raidAction && !raidAction.options.some(([v]) => v === 'lockdown')) raidAction.options.push(['lockdown', 'قفل شامل للسيرفر + طرد الجداد (Go+)']);
  SVC.protection.desc = 'مضاد تدمير مجاني يراقب 22 نوع نشاط (حذف/إنشاء/تعديل رومات ورتب وإيموجي وستيكر وويبهوك، حظر وطرد وبرون، منح رتب خطرة، إضافة بوتات...) بحد ونافذة وعقوبة لكل نوع وقائمة بيضاء مستخدمين ورتب وتراجع عن الفعل. بوابة الدخول ومضاد الهجوم الجماعي من خطة Go.';
}
SVC.backup.fields.push(
  { key: 'schedule_time', type: 'text', max: 5, def: '', label: 'وقت النسخ اليومي الثابت (HH:MM، فاضي = بالفاصل بس)', hint: 'بيتنفذ في أول فحص بعد الوقت ده. أسرع من مرة يوميًا من خطة Prime.' },
  { key: 'schedule_tz', type: 'text', max: 40, def: 'Africa/Cairo', label: 'المنطقة الزمنية لوقت النسخ' },
  { key: 'safety_copy', type: 'bool', def: true, label: 'نسخة أمان قبل أي استعادة', hint: 'لقطة من الحالة الحالية بتتحفظ (آخر 3) قبل تنفيذ الاستعادة، ولو فشلت الاستعادة بتتوقف.' },
  { key: 'require_typed_confirm', type: 'bool', def: false, label: 'تأكيد بكتابة اسم السيرفر للاستعادة الكاملة', hint: 'حذف العناصر الزائدة بيطلب كتابة الاسم دايمًا + مالك السيرفر بس.' },
  { key: 'restore_preset', type: 'select', def: 'safe', label: 'إعداد الاستعادة الجاهز الافتراضي', options: [['safe', 'آمن: ملء الناقص (بنية) — مجاني'], ['structure', 'بنية كاملة (Prime+)'], ['members', 'أعضاء وحظر وإيموجي (Prime+)'], ['settings', 'إعدادات البوت بس (Prime+)'], ['full', 'كل حاجة (Prime+)']] },
);
SVC.backup.desc = 'نسخ احتياطية لهيكل السيرفر وإعدادات البوت بجدول تلقائي ووقت يومي ثابت. المجاني: حتى 3 نسخ، نسخ يومي، استعادة آمنة «ملء الناقص» مع معاينة ونسخة أمان قبل الاستعادة. Go: 5 نسخ وكل 12 ساعة. Prime: 10 نسخ وكل ساعة واستعادة عميقة (كاملة/حذف زائد بتأكيد كتابة الاسم/قوالب/تصدير رسائل/تراجع).';

// ---------- الاقتصاد: أصناف مخصصة + فلوس شات + دخل رتب + مضاعفات + حيوانات ----------
SVC.economy.fields.push(
  { key: 'custom_items', type: 'list', max: 50, label: 'أصناف مخصصة في متجر العملات', addLabel: 'إضافة صنف', itemTitle: 'name', hint: 'الأصناف دي بتظهر في /store. المخزون قيمة ابتدائية بس (المزامنة مش بتصفّره). شيل العنصر من القايمة = الصنف بيتوقف ومخزون الأعضاء منه بيفضل.', item: [
    hidden,
    { key: 'name', type: 'text', max: 80, label: 'اسم الصنف' },
    { key: 'description', type: 'textarea', max: 300, label: 'الوصف' },
    { key: 'price', type: 'number', min: 0, max: 100000000, def: 100, label: 'السعر بالعملات' },
    { key: 'effect', type: 'select', def: 'none', label: 'فعل الاستخدام', options: [['none', 'من غير فعل (للاحتفاظ/البيع)'], ['money', 'منح عملات'], ['role', 'منح رتبة'], ['item', 'منح صنف تاني'], ['xpboost', 'مضاعف XP'], ['mystery', 'صندوق غموض']] },
    { key: 'amount', type: 'number', min: 0, max: 100000000, def: 0, label: 'مبلغ العملات الممنوح (لفعل منح عملات)' },
    { key: 'mult', type: 'text', max: 10, def: '2', label: 'مضاعف XP (لفعل مضاعف XP)' },
    { key: 'role', type: RL, label: 'الرتبة الممنوحة (لفعل منح رتبة)', safe: true },
    { key: 'role_hours', type: 'number', min: 0, max: 8760, def: 0, label: 'مدة الرتبة/المضاعف بالساعات (0 = رتبة دائمة)' },
    { key: 'item_id', type: 'number', min: 0, max: 999999999, def: 0, label: 'رقم الصنف الممنوح (لفعل منح صنف — من /store adminlist)' },
    { key: 'stock', type: 'number', min: -1, max: 1000000, def: -1, label: 'المخزون الابتدائي (-1 = غير محدود)' },
    { key: 'max_per_user', type: 'number', min: 0, max: 100000, def: 0, label: 'أقصى عدد للعضو (0 = بلا حد)' },
    { key: 'required_role', type: RL, label: 'رتبة مطلوبة للشراء (اختياري)' },
    { key: 'forbidden_role', type: RL, label: 'رتبة تمنع الشراء (اختياري)' },
    { key: 'consumable', type: 'bool', def: true, label: 'بيُستخدم (بيختفي بعد الاستخدام)' },
  ] },
  { key: 'chat_money_enabled', type: 'bool', def: false, label: 'فلوس الشات (عملات على الرسائل)' },
  { key: 'chat_money_min', type: 'number', min: 0, max: 100000, def: 1, label: 'فلوس الشات: أقل مبلغ للرسالة' },
  { key: 'chat_money_max', type: 'number', min: 0, max: 100000, def: 5, label: 'فلوس الشات: أعلى مبلغ للرسالة' },
  { key: 'chat_money_cooldown_seconds', type: 'number', min: 5, max: 86400, def: 60, label: 'فلوس الشات: الكولداون بين الدفعات (ثوانٍ)' },
  { key: 'chat_money_daily_cap', type: 'number', min: 0, max: 100000000, def: 200, label: 'فلوس الشات: السقف اليومي للعضو (0 = بلا سقف)' },
  { key: 'chat_money_min_length', type: 'number', min: 0, max: 500, def: 3, label: 'فلوس الشات: أقل طول رسالة' },
  { key: 'chat_money_ignore_channels', type: 'channels', label: 'فلوس الشات: رومات مستثناة' },
  { key: 'chat_money_ignore_roles', type: 'roles', label: 'فلوس الشات: رتب مستثناة' },
  { key: 'role_income', type: 'list', max: 25, label: 'دخل الرتب الدوري', addLabel: 'إضافة رتبة بدخل', itemTitle: 'amount', hint: 'كل عضو معاه الرتبة بياخد المبلغ كل فترة تلقائيًا (أول دفعة بعد فترة كاملة من أول رصد). العضو يشوف دخله بـ /eco income status.', item: [
    hidden,
    { key: 'role', type: RL, label: 'الرتبة' },
    { key: 'amount', type: 'number', min: 1, max: 100000000, def: 100, label: 'المبلغ بالعملات' },
    { key: 'period_hours', type: 'number', min: 1, max: 720, def: 24, label: 'كل كام ساعة' },
  ] },
  { key: 'money_multipliers', type: 'list', max: 25, label: 'مضاعفات الفلوس حسب الرتبة', addLabel: 'إضافة مضاعف', itemTitle: 'mult', hint: 'بيتطبق على فلوس الشات ودخل الرتب (أعلى مضاعف يكسب، سقف ×5).', item: [
    hidden,
    { key: 'role', type: RL, label: 'الرتبة' },
    { key: 'mult', type: 'text', max: 10, def: '1.5', label: 'المضاعف (مثال 1.5 أو 2)' },
  ] },
  { key: 'pets_enabled', type: 'bool', def: true, label: 'الحيوانات الأليفة (/eco pet)' },
  { key: 'pet_adopt_cost', type: 'number', min: 0, max: 100000000, def: 500, label: 'الحيوانات: تكلفة التبني' },
  { key: 'pet_feed_cost', type: 'number', min: 0, max: 100000000, def: 20, label: 'الحيوانات: تكلفة الإطعام' },
  { key: 'pet_train_cost', type: 'number', min: 0, max: 100000000, def: 100, label: 'الحيوانات: تكلفة التدريب' },
  { key: 'pet_race_entry', type: 'number', min: 0, max: 100000000, def: 50, label: 'الحيوانات: رسم دخول السباق' },
  { key: 'pet_race_cooldown_minutes', type: 'number', min: 0, max: 10080, def: 30, label: 'الحيوانات: كولداون السباق (دقائق)' },
  { key: 'bank_enabled', type: 'bool', def: true, label: 'تفعيل البنك (الإيداع — السحب شغال دايمًا)' },
  { key: 'rob_shield_hours', type: 'number', min: 0, max: 720, def: 12, label: 'حماية الضحية بعد سرقة ناجحة (ساعات)' },
);
if (Array.isArray(SVC.economy.commands)) SVC.economy.commands.push('/eco pet', '/eco income', '/store add');

// ---------- المتصدرين: رابط مخصص (slug) ----------
SVC.levels.fields.push(
  { key: 'lb_slug', type: 'text', max: 32, def: '', label: 'رابط المتصدرين المخصص', hint: 'اسم قصير بالإنجليزية (حروف صغيرة وأرقام وشرطات، 3–32) بيخلي صفحة المتصدرين على /lb/الاسم بدل رقم السيرفر. لازم يكون فريد على مستوى كل السيرفرات، وبيشتغل بس مع تفعيل «صفحة المتصدرين العامة». سيبه فاضي للإلغاء.' },
);

// ---------- 🎙️ حارس الصوت: مراقبة روم صوتية ضد الشتائم ----------
SVC.voiceguard = {
  cat: 'security', icon: '🎙️', title: 'حارس الصوت',
  desc: 'البوت يقعد في روم صوتية محددة أو يتنقل بين كل الرومات للأكثر نشاطًا، ويسمع لحظيًا، ولو حد شتم أو أهان شخص يتحذر ثم يتعاقب عند التكرار بالعقوبة اللي تختارها: طرد أو كتم مؤقت أو كتم صوتي.',
  note: 'النسخ الصوتي تقريبي (لهجات وضوضاء)، فالافتراضي تحذير أولًا ثم العقوبة المختارة عند التكرار (الطرد هو الافتراضي). الكتم المؤقت (timeout) يحتاج صلاحية Moderate Members عند البوت وروله فوق رول العضو، وحدّه الأقصى 28 يومًا. الكتم الصوتي يحتاج Mute Members وبيتفك تلقائيًا بعد المدة حتى لو البوت عمل ريستارت. مفيش تسجيل دائم: المقطع في الذاكرة لحد النسخ ثم يُرمى، والنص بيتسجل في اللوج عند مخالفة بس. يحتاج AI_API_KEY في ملف .env بتاع البوت. تعارض الصوت: البوت له اتصال واحد لكل سيرفر، فلو الموسيقى أو إذاعة القرآن شغالة في روم تانية الحارس بيستنى ومش بيزاحمها. وضع «كل الرومات» مراقبة متنقلة لا متزامنة: البوت يراقب روم واحدة في كل لحظة ويتنقل تلقائيًا للروم الأكثر نشاطًا (أعضاء أكتر)، فمش كل الرومات بتتسمع في نفس اللحظة.',
  fields: [
    { key: 'enabled', type: 'bool', def: false, label: 'تفعيل حارس الصوت' },
    { key: 'mode', type: 'select', def: 'single', label: 'وضع المراقبة', options: [['single', 'روم واحدة محددة'], ['all', 'كل الرومات — يتنقل للأكثر نشاطًا']], hint: 'البوت له اتصال صوتي واحد لكل سيرفر، فوضع كل الرومات بيتنقل للروم اللي فيها أعضاء ونشاط أكتر، ومش بيسمع كل الرومات في نفس اللحظة.' },
    { key: 'channel', type: VC, label: 'الروم الصوتية المراقبة (وضع روم واحدة)' },
    { key: 'exempt_channels', type: 'channels', label: 'رومات مستثناة من وضع كل الرومات' },
    { key: 'min_dwell_seconds', type: 'number', min: 30, max: 600, def: 120, label: 'مهلة البقاء الدنيا في الروم (ثانية)', hint: 'البوت ما بيتنقلش لروم تانية قبل ما تعدي المهلة دي، إلا لو رومه فضيت.' },
    { key: 'log_channel', type: CH, label: 'روم اللوج والتنبيهات' },
    { key: 'warn_first', type: 'bool', def: true, label: 'تحذير قبل العقوبة', hint: 'موصى به: بيحمي من العقوبة الخاطئة بسبب خطأ نسخ صوتي.' },
    { key: 'strikes_to_kick', type: 'number', min: 1, max: 10, def: 2, label: 'عدد المخالفات قبل العقوبة' },
    { key: 'severe_kick', type: 'bool', def: false, label: 'عقوبة فورية للإهانة الشديدة', hint: 'نفس نوع العقوبة المختار تحت، بس من أول مرة وبلا تحذير.' },
    { key: 'punishment', type: 'select', def: 'kick', label: 'العقوبة', options: [['kick', 'طرد من السيرفر'], ['timeout', 'كتم مؤقت (timeout) بمدة'], ['voice_mute', 'كتم صوتي في الروم بمدة']], hint: 'اختار بين الطرد والكتم. الافتراضي طرد زي ما كان.' },
    { key: 'timeout_minutes', type: 'number', min: 1, max: 40320, def: 60, label: 'مدة الكتم (دقيقة)', hint: 'للكتم المؤقت والكتم الصوتي. أمثلة: 60 = ساعة، 1440 = يوم، 40320 = 28 يوم (حد ديسكورد الأقصى للكتم المؤقت).' },
    { key: 'fallback_to_kick', type: 'bool', def: false, label: 'لو الكتم تعذر اطرد بدلًا منه', hint: 'مطفأ افتراضيًا: لو الكتم تعذر لصلاحيات أو رولات البوت بيبلغ في اللوج بس. فعّله لو عايز الطرد احتياطي.' },
    { key: 'exempt_admins', type: 'bool', def: true, label: 'استثناء الأدمن' },
    { key: 'exempt_roles', type: 'roles', label: 'رولات مستثناة' },
    { key: 'extra_words', type: 'text', max: 2000, def: '', label: 'ألفاظ إضافية (افصل بفواصل)', hint: 'بتتضاف لقائمة عربي/إنجليزي افتراضية، والكشف بيتعامل مع التشكيل والفرانكو.' },
    { key: 'notice', type: 'bool', def: true, label: 'تنبيه أن الروم مراقب عند بدء المراقبة' },
    { key: 'voice_timer', type: 'bool', def: true, label: '⏱️ مؤقّت وقت التشغيل في الروم الصوتي', hint: 'بيعرض مدة وجود البوت في الروم (HH:MM:SS) في حالة الروم وبيتحدّث كل 5 ثوانٍ.' },
  ],
};
