'use client';
// معاينة حيّة لشكل الرسالة/الإمبد زي ما هتظهر في ديسكورد (بتتحدّث وإنت بتكتب)
function md(text) {
  const out = []; let i = 0;
  const re = /\*\*([^*]+)\*\*|\*([^*]+)\*|__([^_]+)__|`([^`]+)`/g; let m;
  const s = String(text || '');
  while ((m = re.exec(s))) {
    if (m.index > i) out.push(s.slice(i, m.index));
    if (m[1] != null) out.push(<b key={m.index}>{m[1]}</b>);
    else if (m[2] != null) out.push(<i key={m.index}>{m[2]}</i>);
    else if (m[3] != null) out.push(<u key={m.index}>{m[3]}</u>);
    else out.push(<code key={m.index} className="mp-code">{m[4]}</code>);
    i = m.index + m[0].length;
  }
  if (i < s.length) out.push(s.slice(i));
  return out;
}

export default function MessagePreview({ content, title, description, color = '#7c5cff', channel }) {
  const hasEmbed = !!(title || description);
  return (
    <div className="card mp">
      <h2>👁️ معاينة</h2>
      {!content && !hasEmbed ? <div className="empty">اكتب رسالة وهتشوف شكلها هنا.</div> : (
        <div className="mp-msg">
          <img src="/megz-avatar.png" alt="" width="40" height="40" className="mp-av" />
          <div className="mp-body">
            <div className="mp-head"><b>M̷e̷G̷z̷</b><span className="mp-bot">BOT</span>{channel ? <span className="muted" dir="ltr"> · #{channel}</span> : null}</div>
            {content ? <div className="mp-text">{md(content)}</div> : null}
            {hasEmbed ? (
              <div className="mp-embed" style={{ '--mp-c': color }}>
                {title ? <div className="mp-title">{md(title)}</div> : null}
                {description ? <div className="mp-desc">{md(description)}</div> : null}
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
