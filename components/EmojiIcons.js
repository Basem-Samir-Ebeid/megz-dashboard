'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

const ICON_SVG = (body) =>
  `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:-0.125em;flex:none">${body}</svg>`;

export const ICONS = {
  crown: ICON_SVG('<path d="M2 18h20l-2-11-5 5-3-6-3 6-5-5-2 11z"/><path d="M2 21h20"/>'),
  shield: ICON_SVG('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'),
  book: ICON_SVG('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>'),
  music: ICON_SVG('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'),
  mic: ICON_SVG('<rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v5"/><path d="M8 22h8"/>'),
  guitar: ICON_SVG('<path d="M14 4l6 6"/><path d="M17 7L9 15"/><circle cx="7.5" cy="16.5" r="4.5"/><circle cx="7.5" cy="16.5" r="1.2"/>'),
  sax: ICON_SVG('<path d="M6 3h4v12a4 4 0 0 0 8 0v-2h-4"/><path d="M10 8h2"/><path d="M10 12h2"/><path d="M14 13l6-2"/>'),
  skip: ICON_SVG('<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/>'),
  pause: ICON_SVG('<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>'),
  ticket: ICON_SVG('<path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4V7z"/><line x1="13" y1="5" x2="13" y2="19" stroke-dasharray="2 2"/>'),
  star: ICON_SVG('<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>'),
  check: ICON_SVG('<polyline points="20 6 9 17 4 12"/>'),
  warning: ICON_SVG('<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>'),
  chart: ICON_SVG('<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>'),
  gift: ICON_SVG('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>'),
  cart: ICON_SVG('<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>'),
  chat: ICON_SVG('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'),
  users: ICON_SVG('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),
  gear: ICON_SVG('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
  key: ICON_SVG('<circle cx="7.5" cy="15.5" r="5.5"/><path d="M21 2l-9.6 9.6"/><path d="M15.5 7.5l3 3L22 7l-3-3"/>'),
  globe: ICON_SVG('<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>'),
  palette: ICON_SVG('<circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.5-.68 1.5-1.5 0-.39-.15-.74-.39-1.02-.23-.27-.38-.62-.38-1 0-.83.67-1.5 1.5-1.5H16c3.31 0 6-2.69 6-6 0-4.96-4.49-9-10-9z"/>'),
  money: ICON_SVG('<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>'),
  save: ICON_SVG('<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>'),
  wave: ICON_SVG('<path d="M18 11V6a2 2 0 0 0-4 0"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2a8 8 0 0 1-8-8V9a2 2 0 0 1 4 0"/>'),
  sparkles: ICON_SVG('<path d="M12 3l1.9 5.8L20 10.7l-5.8 1.9L12 18.5l-1.9-5.9L4 10.7l6.1-1.9L12 3z"/><path d="M19 3v4"/><path d="M21 5h-4"/>'),
  tools: ICON_SVG('<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>'),
  menu: ICON_SVG('<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>'),
  log: ICON_SVG('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>'),
  keyboard: ICON_SVG('<rect x="2" y="4" width="20" height="16" rx="2"/><line x1="6" y1="8" x2="6.01" y2="8"/><line x1="10" y1="8" x2="10.01" y2="8"/><line x1="14" y1="8" x2="14.01" y2="8"/><line x1="18" y1="8" x2="18.01" y2="8"/><line x1="8" y1="16" x2="16" y2="16"/>'),
  tag: ICON_SVG('<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>'),
  hash: ICON_SVG('<line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/>'),
  alert: ICON_SVG('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>'),
  lock: ICON_SVG('<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),
  bolt: ICON_SVG('<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>'),
  rocket: ICON_SVG('<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/>'),
};

export const EMOJI_MAP = {
  '👑': 'crown',
  '🛡️': 'shield', '🛡': 'shield',
  '📖': 'book', '📚': 'book', '📕': 'book', '📗': 'book',
  '🎵': 'music', '🎶': 'music', '🎧': 'music',
  '🎤': 'mic', '🎙️': 'mic', '🎙': 'mic',
  '🎸': 'guitar',
  '🎷': 'sax',
  '⏭️': 'skip', '⏭': 'skip',
  '⏸️': 'pause', '⏸': 'pause',
  '🎫': 'ticket', '🎟️': 'ticket', '🎟': 'ticket',
  '⭐': 'star', '🌟': 'star', '💫': 'star',
  '✅': 'check', '✔️': 'check', '✔': 'check',
  '⚠️': 'warning', '⚠': 'warning',
  '📊': 'chart', '📈': 'chart', '📉': 'chart',
  '🎁': 'gift',
  '🛒': 'cart', '🛍️': 'cart',
  '💬': 'chat', '💭': 'chat', '🗨️': 'chat',
  '👨‍👩‍👧': 'users', '👨‍👩‍👧‍👦': 'users', '👥': 'users', '👤': 'users',
  '⚙️': 'gear', '⚙': 'gear',
  '🔑': 'key', '🗝️': 'key',
  '🌐': 'globe', '🌍': 'globe', '🌎': 'globe', '🌏': 'globe',
  '🎨': 'palette',
  '💰': 'money', '💵': 'money', '💳': 'money', '🪙': 'money',
  '💾': 'save',
  '👋': 'wave',
  '✨': 'sparkles',
  '🛠️': 'tools', '🛠': 'tools', '🔧': 'tools', '🔨': 'tools',
  '☰': 'menu',
  '🧾': 'log', '📋': 'log', '📝': 'log',
  '⌨️': 'keyboard', '⌨': 'keyboard',
  '🏷️': 'tag', '🏷': 'tag',
  '#️⃣': 'hash',
  '🚨': 'alert', '🔔': 'alert',
  '🔒': 'lock', '🔐': 'lock',
  '⚡': 'bolt',
  '🚀': 'rocket',
};

const KEYS = Object.keys(EMOJI_MAP).sort((a, b) => b.length - a.length);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const EMOJI_RE = new RegExp('(' + KEYS.map(esc).join('|') + ')', 'g');
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CODE', 'PRE', 'SVG', 'NOSCRIPT']);

function shouldSkip(el) {
  if (!el || el.nodeType !== 1) return true;
  if (SKIP_TAGS.has(el.tagName)) return true;
  if (el.closest && (el.closest('[data-keep-emoji]') || el.closest('[data-ico]') || el.closest('svg'))) return true;
  return false;
}

function replaceTextNodes(root) {
  if (!root || !document.createTreeWalker) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue || !EMOJI_RE.test(node.nodeValue)) {
        EMOJI_RE.lastIndex = 0;
        return NodeFilter.FILTER_REJECT;
      }
      EMOJI_RE.lastIndex = 0;
      return shouldSkip(node.parentElement) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    },
  });
  const nodes = [];
  let n;
  while ((n = walker.nextNode())) nodes.push(n);

  for (const node of nodes) {
    const val = node.nodeValue;
    if (!val) continue;
    EMOJI_RE.lastIndex = 0;
    const parts = val.split(EMOJI_RE);
    if (parts.length <= 1) continue;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!part) continue;
      const iconName = EMOJI_MAP[part];
      if (iconName && ICONS[iconName]) {
        const span = document.createElement('span');
        span.setAttribute('data-ico', iconName);
        span.setAttribute('aria-hidden', 'true');
        span.style.display = 'inline-flex';
        span.style.alignItems = 'center';
        span.style.verticalAlign = '-0.125em';
        span.innerHTML = ICONS[iconName];
        frag.appendChild(span);
      } else {
        frag.appendChild(document.createTextNode(part));
      }
    }
    if (node.parentNode) node.parentNode.replaceChild(frag, node);
  }
}

export default function EmojiIcons() {
  const path = usePathname();
  useEffect(() => {
    let t = null;
    let running = false;
    let mo = null;

    const run = () => {
      t = null;
      if (running || !document.body) return;
      running = true;
      try {
        if (mo) mo.disconnect();
        replaceTextNodes(document.body);
      } finally {
        running = false;
        if (mo && document.body) mo.observe(document.body, { childList: true, subtree: true, characterData: true });
      }
    };

    const schedule = (delay = 180) => {
      if (t) clearTimeout(t);
      t = setTimeout(run, delay);
    };

    // Delay initial scan slightly so React hydration settles first
    t = setTimeout(run, 350);

    mo = new MutationObserver((muts) => {
      if (running) return;
      const relevant = muts.some((m) => {
        if (m.type === 'characterData') return !shouldSkip(m.target.parentElement);
        if (m.target && m.target.nodeType === 1 && shouldSkip(m.target)) return false;
        return m.addedNodes && m.addedNodes.length > 0;
      });
      if (relevant) schedule(220);
    });
    if (document.body) mo.observe(document.body, { childList: true, subtree: true, characterData: true });

    return () => {
      if (mo) mo.disconnect();
      if (t) clearTimeout(t);
    };
  }, [path]);

  return null;
}
