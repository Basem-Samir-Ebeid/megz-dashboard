'use client';
import { fillSample } from './MessageEditor';
import TemplateCanvas from './TemplateCanvas';

// معاينة صورة الترحيب. لو فيه قالب مختار بترسم بنفس كود البوت بالظبط، وإلا المعاينة التقريبية للشكل الكلاسيك.
export default function WelcomePreview({ all, guildName }) {
  const tpl = Number(all.image_template);
  if (Number.isInteger(tpl) && tpl >= 0) {
    const bg = all.image_bg_file || (/^https?:\/\//.test(all.image_bg || '') ? all.image_bg : '');
    const opts = {
      template: tpl, kind: 'welcome',
      title: fillSample(all.image_title || '', guildName).split('{userName}').join('Basem'), subtitle: fillSample(all.image_subtitle || '', guildName),
      username: 'Basem', serverName: guildName || 'MeGz', memberCount: 1234,
      accent: all.image_accent_custom ? all.image_accent : '', textColor: all.image_accent_custom ? all.image_text_color : '',
      showAvatar: all.image_avatar !== false, avatarShape: all.image_shape, bgUrl: bg,
    };
    return (
      <div className="field wp-field">
        <label className="lbl">معاينة صورة الترحيب (نفس رسمة البوت)</label>
        <TemplateCanvas opts={opts} scale={0.625} className="wp-cv" />
        <div className="hint">المعاينة بتترسم بنفس كود البوت، فالشكل الفعلي بيطلع زيها.</div>
      </div>
    );
  }
  const bg = /^https?:\/\//.test(all.image_bg || '') ? `url(${all.image_bg}) center/cover` : `linear-gradient(135deg,#12082e,#2a1470 60%,${all.image_accent || '#7c5cff'})`;
  const accent = all.image_accent || '#7c5cff', color = all.image_text_color || '#fff';
  const show = all.image_avatar !== false;
  return (
    <div className="field wp-field">
      <label className="lbl">معاينة صورة الترحيب</label>
      <div className="wp" style={{ background: bg }}>
        <div className="wp-shade" />
        <div className="wp-in">
          {show && <div className="wp-av" style={{ borderColor: accent, borderRadius: all.image_shape === 'square' ? '14%' : '50%' }}>👤</div>}
          <div className="wp-t" style={{ color }}>{fillSample(all.image_title || 'WELCOME', guildName).replaceAll('{userName}', 'Basem')}</div>
          <div className="wp-n" style={{ color: accent }}>Basem</div>
          <div className="wp-s" style={{ color }}>{fillSample(all.image_subtitle || '', guildName)}</div>
        </div>
      </div>
      <div className="hint">المعاينة تقريبية. الصورة الفعلية بيرسمها البوت بخط Cairo بنفس التخطيط. اختار قالب من المعرض فوق عشان معاينة مطابقة.</div>
    </div>
  );
}
