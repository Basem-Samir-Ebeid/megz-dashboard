// تعريف كل الخدمات (بيانات بس — بيستخدمها السيرفر والمتصفح)
const CH = 'channel', VC = 'voice', CAT = 'category', RL = 'role';
const hidden = { key: 'id', type: 'hidden' };

export const CATEGORIES = [
  ['messages', '💬 الرسائل والأعضاء'],
  ['security', '🛡️ الإشراف والأمان'],
  ['members', '👥 المستخدمون والرتب'],
  ['fun', '🎮 الألعاب والتفاعل'],
  ['auto', '⚡ الإحصائيات والعامة'],
];

const panelItem = (exclusive) => [
  hidden,
  { key: 'title', type: 'text', max: 100, label: 'عنوان اللوحة', def: 'اختار رتبتك' },
  { key: 'description', type: 'textarea', max: 500, label: 'الوصف', def: 'اضغط على الزر لتحصل على الرتبة أو تزيلها.' },
  { key: 'roles', type: 'roles', label: 'الرتب (حتى 25)' },
  ...(exclusive ? [{ key: 'exclusive', type: 'bool', label: 'رتبة واحدة بس في المرة', def: false }] : []),
];

export const SVC = {
  welcome: {
    cat: 'messages', icon: '👋', title: 'الترحيب والمغادرة',
    desc: 'رسائل ترحيب ومغادرة، رتبة تلقائية، ورسالة خاصة للعضو الجديد.',
    fields: [
      { key: 'welcome_channel', type: CH, store: 'settings', label: 'روم الترحيب' },
      { key: 'welcome_message', type: 'textarea', store: 'settings', max: 500, label: 'رسالة الترحيب', hint: 'المتغيرات: {user} {server} {count} — سيبها فاضية للرسالة الافتراضية.' },
      { key: 'leave_channel', type: CH, store: 'settings', label: 'روم المغادرة' },
      { key: 'autorole', type: RL, store: 'settings', label: 'الرتبة التلقائية', hint: 'لازم تكون أقل من رتبة البوت.' },
      { key: 'dm_enabled', type: 'bool', label: 'رسالة خاصة للعضو الجديد', def: false },
      { key: 'dm_message', type: 'textarea', max: 500, label: 'نص الرسالة الخاصة', def: '' },
    ],
  },
  embeds: {
    cat: 'messages', icon: '🧾', title: 'الرسائل المخصصة',
    desc: 'ابنِ رسالة (Embed) بعنوان ولون وصورة وابعتها لأي روم.',
    fields: [],
    actions: [{
      key: 'send_embed', label: 'إرسال الرسالة',
      fields: [
        { key: 'channel', type: CH, label: 'الروم', required: true },
        { key: 'title', type: 'text', max: 256, label: 'العنوان' },
        { key: 'description', type: 'textarea', max: 2000, label: 'المحتوى', required: true },
        { key: 'color', type: 'text', max: 7, label: 'اللون (مثال #7c5cff)', def: '#7c5cff' },
        { key: 'image', type: 'text', max: 500, label: 'رابط صورة (اختياري)' },
        { key: 'footer', type: 'text', max: 200, label: 'نص أسفل الرسالة (اختياري)' },
      ],
    }],
  },
  autoreply: {
    cat: 'messages', icon: '↪️', title: 'الرد التلقائي',
    desc: 'حدد كلمة أو جملة، والبوت يرد برسالتك تلقائيًا كل ما حد يكتبها.',
    fields: [{
      key: 'rules', type: 'list', max: 50, label: 'الردود', addLabel: 'إضافة رد',
      item: [
        { key: 'trigger', type: 'text', max: 100, label: 'لو كتب' },
        { key: 'response', type: 'textarea', max: 1000, label: 'رد بـ' },
        { key: 'mode', type: 'select', label: 'المطابقة', def: 'contains', options: [['contains', 'تحتوي على الكلمة'], ['exact', 'تطابق تمامًا']] },
      ],
    }],
  },
  logs: {
    cat: 'messages', icon: '📜', title: 'السجلات',
    desc: 'تسجيل الحذف والتعديل والدخول والخروج وإجراءات الإدارة في روم.',
    fields: [
      { key: 'log_channel', type: CH, store: 'settings', label: 'روم اللوجات' },
      { key: 'message_delete', type: 'bool', label: 'حذف الرسائل', def: true },
      { key: 'message_edit', type: 'bool', label: 'تعديل الرسائل', def: true },
      { key: 'member_join', type: 'bool', label: 'دخول الأعضاء', def: true },
      { key: 'member_leave', type: 'bool', label: 'خروج الأعضاء', def: true },
      { key: 'bans', type: 'bool', label: 'الحظر', def: true },
      { key: 'moderation', type: 'bool', label: 'إجراءات الإدارة والحماية', def: true },
    ],
  },
  tickets: {
    cat: 'messages', icon: '🎫', title: 'التذاكر',
    desc: 'لوحة دعم بزر واحد، وقناة خاصة لكل عضو مع فريق الدعم.',
    fields: [
      { key: 'ticket_category', type: CAT, store: 'settings', label: 'كاتيجوري التذاكر' },
      { key: 'ticket_role', type: RL, store: 'settings', label: 'رتبة الدعم' },
    ],
    actions: [{ key: 'post_ticket_panel', label: 'إرسال لوحة التذاكر', note: 'احفظ الإعدادات الأول.', fields: [{ key: 'channel', type: CH, label: 'الروم', required: true }] }],
  },
  moderation: {
    cat: 'security', icon: '⚖️', title: 'الإشراف',
    desc: 'التحذيرات والإجراء التلقائي لما العضو يوصل لعدد معين.',
    commands: ['/ban', '/kick', '/timeout', '/warn', '/warnings', '/clear', '/lock', '/slowmode'],
    fields: [
      { key: 'warn_threshold', type: 'number', min: 1, max: 10, def: 3, label: 'عدد التحذيرات قبل الإجراء' },
      { key: 'warn_action', type: 'select', def: 'timeout', label: 'الإجراء التلقائي', options: [['timeout', 'تايم أوت'], ['kick', 'طرد'], ['ban', 'حظر'], ['none', 'بدون إجراء']] },
      { key: 'timeout_minutes', type: 'number', min: 1, max: 40320, def: 60, label: 'مدة التايم أوت (دقائق)' },
    ],
  },
  protection: {
    cat: 'security', icon: '🛡️', title: 'الحماية',
    desc: 'منع الروابط والسبام، وحماية من البوتات والحسابات الجديدة والهجمات الجماعية.',
    fields: [
      { key: 'automod_links', type: 'bool', store: 'settings', label: 'منع الروابط', def: false },
      { key: 'automod_spam', type: 'bool', store: 'settings', label: 'منع السبام', def: false },
      { key: 'automod_words', type: 'text', store: 'settings', max: 1000, label: 'كلمات ممنوعة', hint: 'افصل بينهم بفاصلة.', def: '' },
      { key: 'block_bots', type: 'bool', label: 'طرد أي بوت يتضاف', def: false },
      { key: 'allowed_bots', type: 'text', max: 300, label: 'بوتات مسموحة (IDs بفاصلة)', def: '' },
      { key: 'min_account_days', type: 'number', min: 0, max: 365, def: 0, label: 'أقل عمر للحساب بالأيام (0 = معطّل)' },
      { key: 'raid_enabled', type: 'bool', label: 'الحماية من الهجوم الجماعي', def: false },
      { key: 'raid_joins', type: 'number', min: 3, max: 50, def: 8, label: 'عدد الداخلين المشبوه' },
      { key: 'raid_seconds', type: 'number', min: 5, max: 120, def: 15, label: 'خلال كام ثانية' },
      { key: 'raid_minutes', type: 'number', min: 1, max: 60, def: 5, label: 'مدة طرد الداخلين الجدد (دقائق)' },
    ],
  },
  backup: {
    cat: 'security', icon: '💾', title: 'النسخة الاحتياطية',
    desc: 'نسخ احتياطية لهيكل السيرفر (الرتب والرومات والصلاحيات) بجدول تلقائي.',
    note: 'النسخ بتتحمّل كملف JSON. الاستعادة التلقائية مش متاحة حاليًا.',
    extra: 'backups',
    fields: [
      { key: 'auto', type: 'bool', label: 'نسخ احتياطي تلقائي', def: false },
      { key: 'interval_hours', type: 'number', min: 1, max: 168, def: 24, label: 'كل كام ساعة' },
      { key: 'keep', type: 'number', min: 1, max: 10, def: 5, label: 'عدد النسخ المحفوظة' },
    ],
    actions: [{ key: 'create_backup', label: 'إنشاء نسخة الآن', fields: [] }],
  },
  tempvoice: {
    cat: 'security', icon: '🎙️', title: 'الرومات المؤقتة',
    desc: 'العضو يدخل روم معيّن فيتعمل له روم صوتي خاص، ويتحذف لما الكل يخرج.',
    fields: [
      { key: 'hub_channel', type: VC, label: 'روم الإنشاء (اللي بيدخله العضو)' },
      { key: 'name_template', type: 'text', max: 50, def: '🔊 {user}', label: 'اسم الروم', hint: '{user} = اسم العضو' },
      { key: 'user_limit', type: 'number', min: 0, max: 99, def: 0, label: 'حد الأعضاء (0 = بدون حد)' },
    ],
  },
  levels: {
    cat: 'members', icon: '⭐', title: 'المستويات',
    desc: 'XP على الكتابة، رسائل ترقية، ورتب مكافأة عند مستويات معينة.',
    commands: ['/rank', '/top'],
    fields: [
      { key: 'xp_min', type: 'number', min: 1, max: 500, def: 15, label: 'أقل XP للرسالة' },
      { key: 'xp_max', type: 'number', min: 1, max: 500, def: 25, label: 'أعلى XP للرسالة' },
      { key: 'announce', type: 'bool', def: true, label: 'إعلان الترقية' },
      { key: 'announce_channel', type: CH, label: 'روم الإعلان (فاضي = نفس الروم)' },
      {
        key: 'rewards', type: 'list', max: 20, label: 'رتب المستويات', addLabel: 'إضافة مكافأة',
        item: [{ key: 'level', type: 'number', min: 1, max: 500, def: 5, label: 'عند المستوى' }, { key: 'role', type: RL, label: 'الرتبة' }],
      },
    ],
  },
  reactionroles: {
    cat: 'members', icon: '🎭', title: 'ريأكشن رولز',
    desc: 'لوحات بأزرار، العضو يضغط ياخد الرتبة أو يشيلها.',
    fields: [{ key: 'panels', type: 'list', max: 10, label: 'اللوحات', addLabel: 'إضافة لوحة', item: panelItem(true), itemAction: { key: 'post_panel', label: 'إرسال اللوحة' } }],
  },
  colors: {
    cat: 'members', icon: '🎨', title: 'الألوان',
    desc: 'العضو يختار لون اسمه من رتب الألوان (لون واحد في المرة).',
    fields: [{ key: 'panels', type: 'list', max: 5, label: 'لوحات الألوان', addLabel: 'إضافة لوحة', item: panelItem(false), itemAction: { key: 'post_panel', label: 'إرسال اللوحة' } }],
  },
  giveaways: {
    cat: 'fun', icon: '🎁', title: 'السحوبات',
    desc: 'ابدأ سحب على جائزة، والبوت بيختار الفايزين تلقائيًا.',
    commands: ['/giveaway start', '/giveaway end', '/giveaway reroll'],
    extra: 'giveaways', fields: [],
    actions: [{
      key: 'create_giveaway', label: 'بدء السحب',
      fields: [
        { key: 'channel', type: CH, label: 'الروم', required: true },
        { key: 'prize', type: 'text', max: 200, label: 'الجائزة', required: true },
        { key: 'minutes', type: 'number', min: 1, max: 43200, def: 60, label: 'المدة (دقائق)' },
        { key: 'winners', type: 'number', min: 1, max: 20, def: 1, label: 'عدد الفايزين' },
      ],
    }],
  },
  applications: {
    cat: 'fun', icon: '📋', title: 'التقديمات',
    desc: 'نموذج تقديم بأسئلة، والإدارة تقبل أو ترفض بزر.',
    fields: [
      { key: 'review_channel', type: CH, label: 'روم مراجعة الطلبات' },
      { key: 'accept_role', type: RL, label: 'رتبة تتعطى عند القبول' },
      { key: 'title', type: 'text', max: 45, def: 'طلب تقديم', label: 'عنوان النموذج' },
      { key: 'questions', type: 'list', max: 5, label: 'الأسئلة (حتى 5)', addLabel: 'إضافة سؤال', item: [{ key: 'q', type: 'text', max: 45, label: 'السؤال (حتى 45 حرف)' }] },
    ],
    actions: [{ key: 'post_application_panel', label: 'إرسال لوحة التقديم', note: 'احفظ الإعدادات الأول.', fields: [{ key: 'channel', type: CH, label: 'الروم', required: true }] }],
  },
  fun: {
    cat: 'fun', icon: '🎲', title: 'التسلية',
    desc: 'ألعاب سريعة: كرة سحرية، عملة، نرد، حجر ورقة مقص.',
    commands: ['/8ball', '/coinflip', '/dice', '/rps', '/choose', '/poll'], fields: [],
  },
  economy: {
    cat: 'fun', icon: '💰', title: 'الاقتصاد',
    desc: 'عملات، مكافأة يومية، شغل، تحويل، ومقامرة.',
    commands: ['/balance', '/daily', '/work', '/pay', '/gamble'],
    fields: [
      { key: 'daily_min', type: 'number', min: 1, max: 100000, def: 200, label: 'أقل مكافأة يومية' },
      { key: 'daily_max', type: 'number', min: 1, max: 100000, def: 300, label: 'أعلى مكافأة يومية' },
      { key: 'work_min', type: 'number', min: 1, max: 100000, def: 50, label: 'أقل أجر شغل' },
      { key: 'work_max', type: 'number', min: 1, max: 100000, def: 150, label: 'أعلى أجر شغل' },
    ],
  },
  music: {
    cat: 'fun', icon: '🎵', title: 'موسيقى',
    desc: 'تشغيل من YouTube وSoundCloud وSpotify مع قائمة وتكرار.',
    commands: ['/play', '/pause', '/resume', '/skip', '/stop', '/queue', '/nowplaying', '/volume', '/loop', '/shuffle'],
    fields: [{ key: 'default_volume', type: 'number', min: 1, max: 100, def: 50, label: 'مستوى الصوت الافتراضي' }],
  },
  stats: {
    cat: 'auto', icon: '📈', title: 'الإحصائيات',
    desc: 'رومات صوتية بتعرض عدد الأعضاء والبوتات والمتواجدين في الصوت (بتتحدّث كل 10 دقايق).',
    note: 'اعمل رومات صوتية فاضية وامنع الكل من الدخول فيها، وبعدين اختارها هنا.',
    fields: [
      { key: 'members_channel', type: VC, label: 'روم عدد الأعضاء' },
      { key: 'bots_channel', type: VC, label: 'روم عدد البوتات' },
      { key: 'voice_channel', type: VC, label: 'روم المتواجدين في الصوت' },
    ],
  },
  general: {
    cat: 'auto', icon: '🧰', title: 'العامة',
    desc: 'أوامر معلومات ومساعدة للسيرفر والأعضاء.',
    commands: ['/help', '/ping', '/botinfo', '/serverinfo', '/userinfo', '/avatar', '/say'], fields: [],
  },
  autoactions: {
    cat: 'auto', icon: '⚙️', title: 'الإجراءات الآلية',
    desc: 'قواعد «لو حصل كذا نفّذ كذا» — قريبًا.', soon: true, fields: [],
  },
};
