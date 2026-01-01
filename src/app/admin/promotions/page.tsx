import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

import { getAdminContext, canAccess } from '@/lib/auth';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { Badge } from '@/components/ui/badge';
import { Percent } from 'lucide-react';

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
    <AdminPageShell
      title="Promotions"
      subtitle="Create and manage discount codes and special offers."
    >
      <div className="border rounded-xl bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Code</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Type</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Value</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap hidden sm:table-cell">Max Uses</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap hidden md:table-cell">Per User</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Status</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap text-right">Validity</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {promos?.map((p) => (
                <TableRow key={p.code} className="group">
                  <TableCell className="font-mono font-bold text-blue-500 uppercase">{p.code}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="uppercase text-[9px] font-black">
                      {p.discount_type}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-black text-lg">
                    {p.discount_type === 'percentage' ? `${p.value}%` : `$${p.value}`}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell font-medium text-muted-foreground">{p.max_uses ?? '∞'}</TableCell>
                  <TableCell className="hidden md:table-cell font-medium text-muted-foreground">{p.per_user_limit ?? 1}</TableCell>
                  <TableCell>
                    <Badge variant={p.active ? 'default' : 'secondary'} className="uppercase text-[9px] font-black">
                      {p.active ? 'Active' : 'Inactive'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                    {(p.starts_at && new Date(p.starts_at).toLocaleDateString()) || 'NOW'} 
                    <span className="mx-1">→</span> 
                    {(p.ends_at && new Date(p.ends_at).toLocaleDateString()) || 'FOREVER'}
                  </TableCell>
                </TableRow>
              ))}
              {(!promos || promos.length === 0) && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-20 text-muted-foreground text-[10px] font-black uppercase tracking-widest">
                    <Percent className="h-10 w-10 mx-auto mb-4 opacity-10" />
                    No promotions found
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
