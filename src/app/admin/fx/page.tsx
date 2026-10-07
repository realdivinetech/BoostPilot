export const dynamic = 'force-dynamic';

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import Link from 'next/link';
import { getAdminContext, canAccess } from '@/lib/auth';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import FXRefreshButton from '@/features/fx/components/FXRefreshButton';
import FXEditRow from '@/features/fx/components/FXEditRow';

export default async function FXPage() {
  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'fx')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <Link className="underline" href="/login">sign in</Link> as an admin.</p>
      </div>
    );
  }

  let { data: rates, error } = await adminSupabase
    .from('fx_rates')
    .select('*')
    .order('target_currency', { ascending: true });

  if (error || !rates || rates.length === 0) {
    if (error) console.error('Error fetching FX rates:', error);
    rates = [];
  }

  return (
    <AdminPageShell
      title="FX Rates"
      subtitle="Manage currency exchange rates and spreads."
      actions={
        <FXRefreshButton />
      }
    >
      <div className="border rounded-2xl bg-card overflow-hidden shadow-xl shadow-blue-500/5">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="font-black uppercase text-[14px] tracking-widest whitespace-nowrap h-18 px-8">Base</TableHead>
                <TableHead className="font-black uppercase text-[14px] tracking-widest whitespace-nowrap h-18 px-8">Target</TableHead>
                <TableHead className="font-black uppercase text-[14px] tracking-widest whitespace-nowrap h-18 px-8">Rate</TableHead>
                <TableHead className="font-black uppercase text-[14px] tracking-widest whitespace-nowrap h-18 px-8">Spread %</TableHead>
                <TableHead className="font-black uppercase text-[14px] tracking-widest whitespace-nowrap h-18 px-8 hidden sm:table-cell">Source</TableHead>
                <TableHead className="font-black uppercase text-[14px] tracking-widest whitespace-nowrap h-18 px-8 text-right">Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rates?.map((r) => (
                <FXEditRow key={`${r.base_currency}-${r.target_currency}`} rate={r} />
              ))}
              {(!rates || rates.length === 0) && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-40 text-muted-foreground text-[16px] font-black uppercase tracking-widest">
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
