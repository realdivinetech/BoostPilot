import { createClient } from '@/utils/supabase/server';
import { getAdminContext, canAccess } from '@/utils/auth';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default async function PromotionsPage() {
  const supabase = createClient();
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'promotions')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <a className="underline" href="/login">sign in</a> as an admin.</p>
      </div>
    );
  }

  const { data: promos } = await supabase
    .from('promos')
    .select('*')
    .order('created_at', { ascending: false });

  return (
    <div className="container mx-auto py-10">
      <h1 className="text-3xl font-bold mb-6">Promotions</h1>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Code</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Value</TableHead>
            <TableHead>Max Uses</TableHead>
            <TableHead>Per User</TableHead>
            <TableHead>Active</TableHead>
            <TableHead>Dates</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {promos?.map((p) => (
            <TableRow key={p.code}>
              <TableCell className="font-mono">{p.code}</TableCell>
              <TableCell>{p.discount_type}</TableCell>
              <TableCell>{p.value}</TableCell>
              <TableCell>{p.max_uses ?? '-'}</TableCell>
              <TableCell>{p.per_user_limit ?? 1}</TableCell>
              <TableCell>{p.active ? 'Yes' : 'No'}</TableCell>
              <TableCell>
                {(p.starts_at && new Date(p.starts_at).toLocaleDateString()) || '-'} → {(p.ends_at && new Date(p.ends_at).toLocaleDateString()) || '-'}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
