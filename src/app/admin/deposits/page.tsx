import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { getAdminContext, canAccess } from '@/lib/auth';
import AdminPageShell from '@/features/admin/components/AdminPageShell';

export default async function DepositsPage() {
  const supabase = createClient();
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'deposits')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <a className="underline" href="/login">sign in</a> as an admin.</p>
      </div>
    );
  }

  const { data: txs } = await supabase
    .from('transactions')
    .select('id, user_id, amount, currency, reference, status, created_at, metadata, users(username)')
    .eq('type', 'add_fund')
    .order('created_at', { ascending: false });

  return (
    <AdminPageShell
      title="Deposits"
      subtitle="View and manage user deposit transactions."
    >
      <div className="border rounded-2xl bg-card overflow-hidden shadow-xl shadow-blue-500/5">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="font-black uppercase text-[14px] tracking-widest whitespace-nowrap h-16 px-8">Ref / Gateway</TableHead>
                <TableHead className="font-black uppercase text-[14px] tracking-widest whitespace-nowrap h-16 px-8">Payment ID</TableHead>
                <TableHead className="font-black uppercase text-[14px] tracking-widest whitespace-nowrap h-16 px-8">User</TableHead>
                <TableHead className="font-black uppercase text-[14px] tracking-widest whitespace-nowrap h-16 px-8">Amount</TableHead>
                <TableHead className="font-black uppercase text-[14px] tracking-widest whitespace-nowrap h-16 px-8">Status</TableHead>
                <TableHead className="font-black uppercase text-[14px] tracking-widest whitespace-nowrap h-16 px-8">Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {txs?.map((t) => (
                <TableRow key={t.id} className="group hover:bg-blue-500/[0.02] transition-colors">
                  <TableCell className="px-8 py-6">
                    <div className="flex flex-col gap-2">
                      <span className="font-mono text-[14px] font-black text-muted-foreground">{t.reference || t.id.slice(0, 8)}</span>
                      <div className="flex items-center gap-3">
                        <span className="text-[12px] font-black uppercase tracking-widest bg-blue-500/10 px-2 py-1 rounded-lg text-blue-600">{(t.metadata as any)?.gateway || 'Manual'}</span>
                      </div>
                      {(t.metadata as any)?.user_currency && (t.metadata as any)?.user_currency !== 'USD' && (
                        <span className="text-[12px] font-black text-blue-500/60 uppercase tracking-tight">
                          Orig: {(t.metadata as any).user_currency} {((t.metadata as any).amount_user_currency || (t.metadata as any).converted_amount)?.toFixed(2)}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="px-8 py-6">
                    <div className="flex flex-col gap-1">
                      <span className="font-mono text-[13px] font-bold text-muted-foreground/60 break-all max-w-[200px]">
                        {(t.metadata as any)?.invoice_id || 'N/A'}
                      </span>
                      {(t.metadata as any)?.payment_url && (
                        <a 
                          href={(t.metadata as any).payment_url} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-[11px] text-blue-500 hover:underline font-bold uppercase tracking-tighter"
                        >
                          View Payment Page
                        </a>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="px-8 py-6 font-black text-[16px]">
                    @{Array.isArray((t as any).users)
                      ? (t as any).users[0]?.username || 'Unknown'
                      : (t as any).users?.username || 'Unknown'}
                  </TableCell>
                  <TableCell className="px-8 py-6 font-black text-[18px] text-blue-600 dark:text-blue-400">
                    {t.currency} {t.amount}
                  </TableCell>
                  <TableCell className="px-8 py-6">
                    <Badge variant={t.status === 'success' ? 'default' : t.status === 'pending' ? 'secondary' : 'destructive'} className="uppercase text-[12px] font-black px-3 py-1 rounded-lg tracking-widest shadow-sm">
                      {t.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="px-8 py-6 text-[15px] text-muted-foreground font-medium whitespace-nowrap">
                    {new Date(t.created_at).toLocaleString()}
                  </TableCell>
                </TableRow>
              ))}
              {(!txs || txs.length === 0) && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-32 text-muted-foreground text-[16px] font-black uppercase tracking-widest">
                    No deposits found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </AdminPageShell>
  );
}
