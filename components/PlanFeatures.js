'use client';
import { useState } from 'react';

// شرائح خدمات الخطة في صفحة الأسعار: أول 8 بس والباقي ورا زرار توسيع، عشان الكارت يفضل قصير
const LIMIT = 8;

export default function PlanFeatures({ items, moreLabel, showAllLabel, showLessLabel }) {
  const [open, setOpen] = useState(false);
  const hidden = items.length - LIMIT;
  const shown = open || hidden <= 0 ? items : items.slice(0, LIMIT);
  return (
    <div className="plan-feats">
      <div className="chips plan-chips">
        {shown.map((label, i) => <span key={i} className="chip">{label}</span>)}
      </div>
      {hidden > 0 && (
        <button type="button" className="plan-more" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? showLessLabel : `+${hidden} ${moreLabel} — ${showAllLabel}`}
        </button>
      )}
    </div>
  );
}
