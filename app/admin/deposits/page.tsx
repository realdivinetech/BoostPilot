import { createClient } from '@/utils/supabase/server';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { getAdminContext, canAccess } from '@/utils/auth';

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
    .select('id, user_id, amount, currency, reference, status, created_at, users(username)')
    .eq('type', 'add_fund')
    .order('created_at', { ascending: false });

  return (
    <div className="container mx-auto py-10">
      <h1 className="text-3xl font-bold mb-6">Deposits</h1>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Ref</TableHead>
            <TableHead>User</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Date</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {txs?.map((t) => (
            <TableRow key={t.id}>
              <TableCell className="font-mono text-xs">{t.reference || t.id.slice(0,8)}</TableCell>
              <TableCell>
                {Array.isArray((t as any).users)
                  ? (t as any).users[0]?.username || 'Unknown'
                  : (t as any).users?.username || 'Unknown'}
              </TableCell>
              <TableCell>{t.currency} {t.amount}</TableCell>
              <TableCell>
                <Badge variant={t.status === 'success' ? 'default' : t.status === 'pending' ? 'secondary' : 'destructive'}>
                  {t.status}
                </Badge>
              </TableCell>
              <TableCell>{new Date(t.created_at).toLocaleString()}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
