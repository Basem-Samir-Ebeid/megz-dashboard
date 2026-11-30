import { NextResponse } from 'next/server';
import { SUPPORT_URL, CONTACT_EMAIL } from '@/lib/links';

export const dynamic = 'force-dynamic';
// روابط عامة للبوت (أمر /support): بتتحدّث من lib/links.js
export async function GET() { return NextResponse.json({ support: SUPPORT_URL || null, contact: CONTACT_EMAIL || null }); }
