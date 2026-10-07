export const dynamic = 'force-dynamic';

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import Link from 'next/link';
import { getAdminContext, canAccess } from '@/lib/auth';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { Badge } from '@/components/ui/badge';
import { Bell } from 'lucide-react';

export default async function NotificationsPage() {
  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'notifications')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <Link className="underline" href="/login">sign in</Link> as an admin.</p>
      </div>
    );
  }

  const { data: notifications } = await adminSupabase
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <AdminPageShell
      title="Notification Center"
      subtitle="View recent system and user notifications."
    >
      <div className="border rounded-xl bg-card overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="font-black uppercase text-[11px] tracking-widest whitespace-nowrap h-12 px-6">ID</TableHead>
                <TableHead className="font-black uppercase text-[11px] tracking-widest whitespace-nowrap h-12 px-6">User</TableHead>
                <TableHead className="font-black uppercase text-[11px] tracking-widest whitespace-nowrap h-12 px-6">Type</TableHead>
                <TableHead className="font-black uppercase text-[11px] tracking-widest whitespace-nowrap h-12 px-6">Status</TableHead>
                <TableHead className="font-black uppercase text-[11px] tracking-widest whitespace-nowrap h-12 px-6 hidden md:table-cell">Payload</TableHead>
                <TableHead className="font-black uppercase text-[11px] tracking-widest whitespace-nowrap h-12 px-6 text-right">Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {notifications?.map((n) => (
                <TableRow key={n.id} className="group hover:bg-muted/30 transition-colors">
                  <TableCell className="px-6 py-4 font-mono text-[12px] font-bold text-muted-foreground">{String(n.id).slice(0, 8)}</TableCell>
                  <TableCell className="px-6 py-4 font-mono text-[13px] truncate max-w-[150px] font-medium">{n.user_id}</TableCell>
                  <TableCell className="px-6 py-4">
                    <Badge variant="outline" className="uppercase text-[10px] font-black px-2 py-0.5">
                      {n.type}
                    </Badge>
                  </TableCell>
                  <TableCell className="px-6 py-4">
                    <Badge variant={n.status === 'sent' ? 'default' : 'secondary'} className="uppercase text-[10px] font-black px-2 py-0.5">
                      {n.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="px-6 py-4 hidden md:table-cell max-w-[400px] truncate text-[12px] text-muted-foreground font-mono bg-muted/20">
                    {JSON.stringify(n.payload)}
                  </TableCell>
                  <TableCell className="px-6 py-4 text-right text-[13px] text-muted-foreground whitespace-nowrap font-medium">
                    {new Date(n.created_at).toLocaleString()}
                  </TableCell>
                </TableRow>
              ))}
              {(!notifications || notifications.length === 0) && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-24 text-muted-foreground text-[11px] font-black uppercase tracking-widest">
                    <Bell className="h-12 w-12 mx-auto mb-5 opacity-20 text-blue-500" />
                    No notifications found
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
