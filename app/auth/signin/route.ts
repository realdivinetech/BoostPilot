import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

export async function POST(req: Request) {
  const supabase = createClient();
  const form = await req.formData();
  const provider = String(form.get('provider') || '');
  const redirectTo = String(form.get('redirect_to') || '');

  try {
    if (!provider) {
      return NextResponse.json({ error: 'Missing provider' }, { status: 400 });
    }
    if (provider === 'github' || provider === 'google') {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: provider as 'github' | 'google',
        options: { redirectTo },
      });
      if (error) throw error;
      return NextResponse.redirect(data.url ?? redirectTo);
    }
    return NextResponse.json({ error: 'Unsupported provider' }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}

