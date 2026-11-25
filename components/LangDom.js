'use client';
import { useEffect } from 'react';
import { EN } from '@/lib/en';

const ATTRS = ['placeholder', 'title', 'aria-label'];
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE']);

function trText(raw) {
  const k = raw.trim();
  if (!k || !/[\u0600-\u06FF]/.test(k)) return null;
  let out = EN[k];
  if (!out) {
    const m = k.match(/^([^\p{L}\p{N}\s]+)\s+(.+)$/u);
    if (m && EN[m[2]]) out = `${m[1]} ${EN[m[2]]}`;
  }
  return out ? raw.replace(k, out) : null;
}
// ما نلمسش عنصر React لسه ماخلّصش الـhydration بتاعه (وإلا بيحصل Hydration error)
const hydrated = (el) => !el || Object.keys(el).some((k) => k.startsWith('__reactFiber') || k.startsWith('__reactProps'));
let pending = false;
function walk(root) {
  pending = false;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement && SKIP.has(n.parentElement.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  for (const n of nodes) { const o = trText(n.nodeValue); if (!o) continue; if (!hydrated(n.parentElement)) { pending = true; continue; } n.nodeValue = o; }
  if (root.querySelectorAll) {
    root.querySelectorAll('[placeholder],[title],[aria-label]').forEach((el) => {
      if (!hydrated(el)) { pending = true; return; }
      for (const a of ATTRS) { const v = el.getAttribute(a); if (v) { const o = trText(v); if (o) el.setAttribute(a, o); } }
    });
  }
}

export default function LangDom({ lang }) {
  useEffect(() => {
    if (lang !== 'en') return undefined;
    let t = null;
    const run = () => { t = null; walk(document.body); if (pending) t = requestAnimationFrame(() => setTimeout(run, 250)); const o = trText(document.title); if (o) document.title = o; };
    run();
    const mo = new MutationObserver(() => { if (!t) t = requestAnimationFrame(run); });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => { mo.disconnect(); if (t) cancelAnimationFrame(t); };
  }, [lang]);
  return null;
}
