import { NextResponse } from 'next/server';

export async function POST() {
  try {
    // Call the Supabase function endpoint (assumes deployed and accessible)
    const endpoint = process.env.NEXT_PUBLIC_FX_REFRESH_URL;
    if (!endpoint) {
      return NextResponse.json({ error: 'NEXT_PUBLIC_FX_REFRESH_URL not configured' }, { status: 400 });
    }
    const res = await fetch(endpoint, { method: 'POST' });
    const data = await res.json();
    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}

