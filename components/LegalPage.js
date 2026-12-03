import { SUPPORT_URL, CONTACT_EMAIL } from '@/lib/links';
import { UPDATED } from '@/lib/legal';
import { getLang } from '@/lib/lang';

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

const LANG_NAMES = { ar: 'العربية', en: 'English', fr: 'Français', es: 'Español', tr: 'Türkçe', it: 'Italiano' };

export default async function LegalPage({ doc }) {
  const cur = await getLang();
  const langs = Object.keys(LANG_NAMES).filter((l) => doc[l]).sort((a, b) => (a === cur ? -1 : b === cur ? 1 : 0));
  return (
    <div style={{ maxWidth: 860, margin: '0 auto', padding: '24px 14px' }}>
      <div className="chips" style={{ marginBottom: 12 }}>
        {langs.map((l) => <a key={l} className="chip" href={`#${l}`}>{LANG_NAMES[l]}</a>)}
        <span className="muted" style={{ alignSelf: 'center' }}>{doc.updated || UPDATED}</span>
      </div>
      {langs.map((l) => <div key={l} id={l}><Block d={doc[l]} lang={l} /></div>)}
    </div>
  );
}
