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
      <div className="border rounded-xl bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Ref / Gateway</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">User</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Amount</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Status</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {txs?.map((t) => (
                <TableRow key={t.id} className="group">
                  <TableCell>
                    <div className="flex flex-col gap-0.5">
                      <span className="font-mono text-[10px] text-muted-foreground">{t.reference || t.id.slice(0, 8)}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[8px] font-black uppercase tracking-widest opacity-40">{ (t.metadata as any)?.gateway || 'Manual' }</span>
                        { (t.metadata as any)?.invoice_id && (
                          <span className="text-[8px] font-medium text-muted-foreground/30 font-mono">ID: {(t.metadata as any).invoice_id.slice(0, 8)}...</span>
                        )}
                      </div>
                      { (t.metadata as any)?.user_currency && (t.metadata as any)?.user_currency !== 'USD' && (
                        <span className="text-[8px] font-bold text-blue-500/50 uppercase tracking-tighter">
                          Orig: {(t.metadata as any).user_currency} {(t.metadata as any).converted_amount?.toFixed(2)}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="font-bold">
                    {Array.isArray((t as any).users)
                      ? (t as any).users[0]?.username || 'Unknown'
                      : (t as any).users?.username || 'Unknown'}
                  </TableCell>
                  <TableCell className="font-black">
                    {t.currency} {t.amount}
                  </TableCell>
                  <TableCell>
                    <Badge variant={t.status === 'success' ? 'default' : t.status === 'pending' ? 'secondary' : 'destructive'} className="uppercase text-[9px] font-black">
                      {t.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {new Date(t.created_at).toLocaleString()}
                  </TableCell>
                </TableRow>
              ))}
              {(!txs || txs.length === 0) && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-20 text-muted-foreground text-[10px] font-black uppercase tracking-widest">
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
