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

  return (
    <div className="container mx-auto py-10">
      <h1 className="text-3xl font-bold mb-6">Admin Login</h1>
      <p className="text-sm text-muted-foreground mb-6">
        Sign in with your email and password. Only admin accounts have access.
      </p>
      <form action="/auth/signin" method="post" className="max-w-sm space-y-4">
        <input type="hidden" name="redirect_to" value={redirectTo} />
        <div className="flex flex-col gap-2">
          <label htmlFor="email" className="text-sm font-medium">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            required
            className="rounded-md border px-3 py-2"
            placeholder="admin@example.com"
            autoComplete="email"
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="password" className="text-sm font-medium">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            required
            className="rounded-md border px-3 py-2"
            placeholder="Your password"
            autoComplete="current-password"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-md bg-secondary text-secondary-foreground hover:bg-secondary/80 w-full"
        >
          Sign In
        </button>
      </form>
    </div>
  );
}
