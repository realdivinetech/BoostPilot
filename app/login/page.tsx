import { createClient } from '@/utils/supabase/server';
import Link from 'next/link';

export default async function LoginPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Already Signed In</h1>
        <p className="mb-4">You are signed in as {user.email}</p>
        <Link href="/" className="px-4 py-2 rounded-md bg-primary text-primary-foreground">
          Go to Dashboard
        </Link>
      </div>
    );
  }

  const redirectTo =
    process.env.NEXT_PUBLIC_SITE_URL ||
    'http://localhost:3000/';

  const providers = [
    { name: 'GitHub', id: 'github' },
    { name: 'Google', id: 'google' },
  ];

  return (
    <div className="container mx-auto py-10">
      <h1 className="text-3xl font-bold mb-6">Admin Login</h1>
      <p className="text-sm text-muted-foreground mb-6">
        Sign in with a supported provider. Only admin accounts have access.
      </p>
      <div className="flex flex-col gap-3 max-w-sm">
        {providers.map((p) => (
          <form
            key={p.id}
            action="/auth/signin"
            method="post"
            className="contents"
          >
            <input type="hidden" name="provider" value={p.id} />
            <input type="hidden" name="redirect_to" value={redirectTo} />
            <button
              type="submit"
              className="px-4 py-2 rounded-md bg-secondary text-secondary-foreground hover:bg-secondary/80"
            >
              Continue with {p.name}
            </button>
          </form>
        ))}
      </div>
    </div>
  );
}
