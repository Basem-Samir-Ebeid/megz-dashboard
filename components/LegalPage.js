import { SUPPORT_URL, CONTACT_EMAIL } from '@/lib/links';
import { UPDATED } from '@/lib/legal';

function fill(s) {
  const parts = String(s).split(/(\{CONTACT\}|\{SUPPORT\})/);
  return parts.map((p, i) => {
    if (p === '{SUPPORT}' || p === '{CONTACT}') {
      if (p === '{CONTACT}' && CONTACT_EMAIL) return <a key={i} href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
      return SUPPORT_URL ? <a key={i} href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">{SUPPORT_URL}</a> : null;
    }
    return p;
  });
}

function Block({ d, lang }) {
  return (
    <div className="card" dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang} style={{ marginBottom: 14 }}>
      <h1 style={{ fontSize: 24 }}>{d.title}</h1>
      <p className="muted" style={{ margin: '6px 0 14px' }}>{d.intro}</p>
      {d.sections.map(([h, b], i) => (
        <section key={i} style={{ marginBottom: 12 }}>
          <h3>{i + 1}. {h}</h3>
          <p style={{ margin: '4px 0', lineHeight: 1.9, whiteSpace: 'pre-line' }}>{fill(b)}</p>
        </section>
      ))}
    </div>
  );
}

export default function LegalPage({ doc }) {
  return (
    <div style={{ maxWidth: 860, margin: '0 auto', padding: '24px 14px' }}>
      <div className="chips" style={{ marginBottom: 12 }}>
        <a className="chip" href="#ar">العربية</a>
        <a className="chip" href="#en">English</a>
        <span className="muted" style={{ alignSelf: 'center' }}>{doc.updated || UPDATED}</span>
      </div>
      <div id="ar"><Block d={doc.ar} lang="ar" /></div>
      <div id="en"><Block d={doc.en} lang="en" /></div>
    </div>
  );
}
