import { X, ExternalLink, ShieldAlert, LogOut } from 'lucide-react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';

export default async function AccessDenied() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-8 text-center">
      <div className="max-w-md w-full space-y-8 animate-in fade-in zoom-in duration-500">
        {/* Error Icon */}
        <div className="relative mx-auto w-24 h-24">
          <div className="absolute inset-0 bg-red-500/20 blur-3xl rounded-full"></div>
          <div className="relative w-full h-full bg-red-500/10 border border-red-500/20 rounded-full flex items-center justify-center">
            <ShieldAlert className="w-12 h-12 text-red-500" />
          </div>
        </div>

        {/* Text Content */}
        <div className="space-y-3">
          <h1 className="text-2xl font-black text-foreground uppercase tracking-tight">Access Restricted</h1>
          <p className="text-muted-foreground text-sm leading-relaxed">
            {user 
              ? <>The account <span className="text-foreground font-bold">{user.email}</span> does not have the necessary permissions to access the Admin Panel.</>
              : <>You must be logged in as an administrator to view this page.</>
            }
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <Link 
            href="/login" 
            className="flex items-center justify-center gap-2 w-full py-4 bg-primary text-primary-foreground rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-primary/90 transition-all active:scale-[0.98]"
          >
            {user ? "Sign in as different user" : "Sign In"}
            <ExternalLink className="w-4 h-4" />
          </Link>

          {user && (
            <form action="/auth/signout" method="post">
              <button 
                type="submit"
                className="flex items-center justify-center gap-2 w-full py-4 bg-background border border-input text-foreground rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-accent transition-all active:scale-[0.98]"
              >
                Sign Out
                <LogOut className="w-4 h-4" />
              </button>
            </form>
          )}

          <Link 
            href="/miniapp" 
            className="text-xs font-bold text-muted-foreground uppercase tracking-widest hover:text-primary transition-colors pt-4"
          >
            Return to Mini App
          </Link>
        </div>
      </div>
    </div>
  );
}
