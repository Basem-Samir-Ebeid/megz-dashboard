import { NextResponse } from 'next/server';

// باقات الوكالات اتشالت بقرار المالك — الـAPI مقفول، والبيانات القديمة في قاعدة البيانات زي ما هي.
const gone = () => NextResponse.json({ error: 'agency plans removed' }, { status: 410 });

export const GET = gone;
export const POST = gone;
