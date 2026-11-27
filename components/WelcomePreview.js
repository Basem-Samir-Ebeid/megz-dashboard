import { fillSample } from './MessageEditor';

// معاينة تقريبية لصورة الترحيب (الصورة الحقيقية بيرسمها البوت)
export default function WelcomePreview({ all, guildName }) {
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
      <div className="hint">المعاينة تقريبية. الصورة الفعلية بيرسمها البوت بخط Cairo بنفس التخطيط.</div>
    </div>
  );
}
