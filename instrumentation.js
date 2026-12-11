// تنبيهات أخطاء الداشبورد: أي خطأ سيرفر بيتبعت لروم ديسكورد عن طريق Webhook.
// اضبط ERROR_WEBHOOK_URL في Vercel Environment Variables (نفس ويب هوك أخطاء البوت).
// من غيره الملف ده مش بيعمل حاجة، والأخطاء بتفضل في Vercel logs بس.
const recent = new Map();

export async function onRequestError(err, request, context) {
  const url = process.env.ERROR_WEBHOOK_URL;
  if (!url) return;
  try {
    const where = `dashboard:${context?.routePath || request?.path || 'unknown'}`;
    const msg = String(err?.stack || err?.message || err).slice(0, 1500);
    const key = `${where}:${msg.slice(0, 200)}`;
    const now = Date.now();
    if ((recent.get(key) || 0) > now - 60000) return; // نفس الخطأ مرة في الدقيقة بس
    recent.set(key, now);
    if (recent.size > 100) recent.delete(recent.keys().next().value);
    await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        username: 'MeGz errors',
        content: `🚨 **${where}** (${request?.method || ''} ${request?.path || ''})\n\`\`\`\n${msg.replace(/```/g, "'''")}\n\`\`\``,
      }),
      signal: AbortSignal.timeout(8000),
    }).catch(() => {});
  } catch { /* الإبلاغ اختياري — منكسرش الطلب عشانه */ }
}
