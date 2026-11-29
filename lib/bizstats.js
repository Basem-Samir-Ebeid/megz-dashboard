// حسابات إحصائيات الأعمال من طلبات الدفع (دالة صافية، بتتجرّب لوحدها)
export function bizStats(pays, subs, now = Date.now()) {
  const ok = pays.filter((p) => p.status === 'approved' && p.decided_at).sort((a, b) => new Date(a.decided_at) - new Date(b.decided_at));
  const seen = new Set();
  const byMonth = {};
  const plans = {};
  let renew = 0, fresh = 0, disc = 0, discAmt = 0;
  for (const p of ok) {
    const isRenew = seen.has(p.guild_id);
    seen.add(p.guild_id);
    const m = new Date(p.decided_at).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }).slice(0, 7);
    byMonth[m] ||= { month: m, fresh: 0, renew: 0, total: 0 };
    byMonth[m][isRenew ? 'renew' : 'fresh']++;
    byMonth[m].total += Number(p.amount_num || 0);
    if (isRenew) renew++; else fresh++;
    const k = p.plan_name || '—';
    plans[k] ||= { name: k, n: 0, total: 0 };
    plans[k].n++; plans[k].total += Number(p.amount_num || 0);
    if (p.coupon_code) { disc++; discAmt += Number(p.amount_num || 0); }
  }
  const total = ok.reduce((a, p) => a + Number(p.amount_num || 0), 0);
  const day = 864e5;
  const soon = subs.filter((s) => { const d = new Date(s.expires_at) - now; return d > 0 && d <= 14 * day; })
    .sort((a, b) => new Date(a.expires_at) - new Date(b.expires_at))
    .map((s) => ({ guild_id: s.guild_id, name: s.guild_name, plan: s.plan_name, days: Math.ceil((new Date(s.expires_at) - now) / day) }));
  return {
    months: Object.values(byMonth).sort((a, b) => b.month.localeCompare(a.month)).slice(0, 6),
    plans: Object.values(plans).sort((a, b) => b.n - a.n),
    renewRate: ok.length ? Math.round((renew / ok.length) * 100) : 0,
    renew, fresh, avg: ok.length ? Math.round(total / ok.length) : 0, disc, discAmt, soon,
  };
}
