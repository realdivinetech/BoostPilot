import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(req: Request) {
  const supabase = await createClient();
  const form = await req.formData();
  const email = String(form.get('email') || '');
  const password = String(form.get('password') || '');

  if (!email || !password) {
    return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    const url = new URL('/login', req.url)
    url.searchParams.set('error', 'Invalid credentials, please try again')
    return NextResponse.redirect(url)
  }

  return NextResponse.redirect(new URL('/admin', req.url));
}
