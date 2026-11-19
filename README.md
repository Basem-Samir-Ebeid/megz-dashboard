# MeGz Dashboard ✦

لوحة تحكم Next.js 14 للبوت — بتشتغل على Vercel وبتستخدم **نفس قاعدة Neon** بتاعة البوت.

## الإعداد
1. **Discord Developer Portal → OAuth2**
   - انسخ `Client ID` و `Client Secret`.
   - في **Redirects** ضيف: `https://<دومينك>/api/auth/callback`
2. **Vercel → Settings → Environment Variables**:
   `DISCORD_CLIENT_ID` · `DISCORD_CLIENT_SECRET` · `DISCORD_BOT_TOKEN` · `DATABASE_URL` · `APP_URL`
3. ارفع الكود على GitHub وانشره على Vercel (أو `vercel --prod`).
4. شغّل البوت (نسخة v2 اللي فيها heartbeat) — بعد 30 ثانية الداشبورد هتعرض "متصل".

## الصفحات
- `/` الرئيسية + حالة البوت الحية
- `/dashboard` سيرفراتك
- `/dashboard/<id>` نظرة عامة · إعدادات · **القنوات (الخدمات لكل روم)** · متصدرين · تحذيرات
- `/invite` دعوة البوت (بصلاحيات جاهزة)

## الأمان
- الجلسات في قاعدة البيانات (الكوكي بيحمل ID عشوائي فقط).
- كل تعديل بيتأكد إنك بتدير السيرفر فعلًا (Manage Server) والبوت موجود فيه.
- حماية CSRF بفحص Origin + JSON فقط.
