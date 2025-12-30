import { createClient } from '@/utils/supabase/server';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getAdminContext, canAccess } from '@/utils/auth';

export default async function FXPage() {
  const supabase = createClient();
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'fx')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <a className="underline" href="/login">sign in</a> as an admin.</p>
      </div>
    );
  }

  const { data: rates } = await supabase
    .from('fx_rates')
    .select('*')
    .order('updated_at', { ascending: false });

  return (
    <div className="container mx-auto py-10">
      <h1 className="text-3xl font-bold mb-6">FX Rates</h1>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Base</TableHead>
            <TableHead>Target</TableHead>
            <TableHead>Rate</TableHead>
            <TableHead>Spread %</TableHead>
            <TableHead>Source</TableHead>
            <TableHead>Updated</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rates?.map((r) => (
            <TableRow key={`${r.base_currency}-${r.target_currency}`}>
              <TableCell>{r.base_currency}</TableCell>
              <TableCell>{r.target_currency}</TableCell>
              <TableCell>{r.rate}</TableCell>
              <TableCell>{r.spread_pct}</TableCell>
              <TableCell>{r.source}</TableCell>
              <TableCell>{new Date(r.updated_at).toLocaleString()}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div className="mt-6">
        <form action="/api/fx/refresh" method="post">
          <button className="px-4 py-2 rounded-md bg-primary text-primary-foreground">Refresh Rates</button>
        </form>
      </div>
    </div>
  );
}
