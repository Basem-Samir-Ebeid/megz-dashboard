'use client';
import { fillSample } from './MessageEditor';
import TemplateCanvas from './TemplateCanvas';
import { INFO_SAMPLE } from '../lib/infoSample';

// معاينة صورة الترحيب. لو فيه قالب مختار بترسم بنفس كود البوت بالظبط، وإلا المعاينة التقريبية للشكل الكلاسيك.
export default function WelcomePreview({ all, guildName, prefix = 'image_', kind = 'welcome' }) {
  const g = (k) => all[prefix + k];
  const tpl = Number(g('template'));
  if (Number.isInteger(tpl) && tpl >= 0) {
    const bg = g('bg_file') || (prefix === 'image_' && kind === 'welcome' && /^https?:\/\//.test(all.image_bg || '') ? all.image_bg : '');
    const opts = {
      template: tpl, kind,
      title: fillSample(g('title') || '', guildName).split('{userName}').join('Basem').split('{boostCount}').join('7').split('{level}').join('5'), subtitle: fillSample(g('subtitle') || '', guildName).split('{boostCount}').join('7').split('{level}').join('5'),
      username: 'Basem', serverName: guildName || 'M̷e̷G̷z̷', memberCount: 1234,
      accent: g('accent_custom') ? g('accent') : '', textColor: g('accent_custom') ? g('text_color') : '',
      showAvatar: g('avatar') !== false, avatarShape: g('shape'), bgUrl: bg,
    };
    if (kind === 'info') { opts.info = g('stats') === false ? { ...INFO_SAMPLE, level: undefined, coins: undefined } : INFO_SAMPLE; opts.subtitle = ''; }
    return (
      <div className="field wp-field">
        <label className="lbl">معاينة صورة الترحيب (نفس رسمة البوت)</label>
        <TemplateCanvas opts={opts} scale={0.625} className="wp-cv" />
        <div className="hint">المعاينة بتترسم بنفس كود البوت، فالشكل الفعلي بيطلع زيها.</div>
      </div>
    );
  }
  if (kind !== 'welcome') return <div className="field wp-field"><label className="lbl">معاينة الكارت</label><div className="hint">اختار قالب من المعرض عشان تظهر المعاينة.</div></div>;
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
