import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getAdminContext, canAccess } from '@/lib/auth';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import FXRefreshButton from '@/features/fx/components/FXRefreshButton';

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
    <AdminPageShell
      title="FX Rates"
      subtitle="Manage currency exchange rates and spreads."
      actions={
        <FXRefreshButton />
      }
    >
      <div className="border rounded-xl bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Base</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Target</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Rate</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Spread %</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap hidden sm:table-cell">Source</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap text-right">Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rates?.map((r) => (
                <TableRow key={`${r.base_currency}-${r.target_currency}`} className="group">
                  <TableCell className="font-bold">{r.base_currency}</TableCell>
                  <TableCell className="font-bold">{r.target_currency}</TableCell>
                  <TableCell className="font-black">{r.rate}</TableCell>
                  <TableCell>
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black bg-blue-500/10 text-blue-500 uppercase">
                      {r.spread_pct}%
                    </span>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-xs text-muted-foreground uppercase tracking-widest font-bold">{r.source}</TableCell>
                  <TableCell className="text-right text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(r.updated_at).toLocaleString()}
                  </TableCell>
                </TableRow>
              ))}
              {(!rates || rates.length === 0) && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-20 text-muted-foreground text-[10px] font-black uppercase tracking-widest">
                    No exchange rates found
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
