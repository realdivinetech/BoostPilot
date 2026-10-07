import { createClient } from '@/lib/supabase/server';
import Link from 'next/link';

export default async function LoginPage({ searchParams }: { searchParams?: Promise<Record<string, string>> }) {
  const resolvedSearchParams = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background px-4 bp-fade-in">
        <div className="w-full max-w-md rounded-lg border bg-card p-8 shadow-lg text-center space-y-6">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold">Already Signed In</h1>
            <p className="text-sm text-muted-foreground">You are signed in as <span className="font-medium text-foreground">{user.email}</span></p>
          </div>
          
          <div className="flex flex-col gap-3">
            <Link href="/admin" className="w-full px-4 py-2.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium">
              Go to Admin Panel
            </Link>
            
            <form action="/auth/signout" method="post">
              <button type="submit" className="w-full px-4 py-2.5 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground transition-colors text-sm font-medium">
                Sign Out
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background px-4 bp-fade-in">
      <div className="w-full max-w-md rounded-lg border bg-card p-6 shadow-lg">
        <div className="mb-6 text-center">
          <div className="text-2xl font-bold">BoostPilot</div>
          <div className="text-sm text-muted-foreground mt-1">Sign in to continue</div>
        </div>
        {!!resolvedSearchParams?.error && (
          <div role="alert" className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 text-destructive px-3 py-2 text-sm">
            {resolvedSearchParams.error}
          </div>
        )}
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
            className="px-4 py-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 w-full transition-colors duration-200"
          >
            Sign In
          </button>
        </form>
      </div>
    </div>
  );
}
