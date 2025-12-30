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
    <div className="min-h-screen w-full flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md rounded-lg border bg-card p-6 shadow-sm">
        <div className="mb-6 text-center">
          <div className="text-2xl font-bold">BoostPilot Admin</div>
          <div className="text-sm text-muted-foreground mt-1">Sign in to continue</div>
        </div>
        <form action="/auth/signin" method="post" className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="email" className="text-sm font-medium">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              required
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              placeholder="admin@example.com"
              autoComplete="email"
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="password" className="text-sm font-medium">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              required
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              placeholder="Your password"
              autoComplete="current-password"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 w-full"
          >
            Sign In
          </button>
        </form>
      </div>
    </div>
  );
}
