import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getAdminContext, canAccess } from '@/lib/auth';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { Badge } from '@/components/ui/badge';
import { Bell } from 'lucide-react';

export default async function NotificationsPage() {
  const supabase = createClient();
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'notifications')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <a className="underline" href="/login">sign in</a> as an admin.</p>
      </div>
    );
  }

  const { data: notifications } = await supabase
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <AdminPageShell
      title="Notification Center"
      subtitle="View recent system and user notifications."
    >
      <div className="border rounded-xl bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">ID</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">User</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Type</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Status</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap hidden md:table-cell">Payload</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap text-right">Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {notifications?.map((n) => (
                <TableRow key={n.id} className="group">
                  <TableCell className="font-mono text-[10px] text-muted-foreground">{String(n.id).slice(0, 8)}</TableCell>
                  <TableCell className="font-mono text-xs truncate max-w-[100px]">{n.user_id}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="uppercase text-[9px] font-black">
                      {n.type}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={n.status === 'sent' ? 'default' : 'secondary'} className="uppercase text-[9px] font-black">
                      {n.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden md:table-cell max-w-[300px] truncate text-xs text-muted-foreground font-mono">
                    {JSON.stringify(n.payload)}
                  </TableCell>
                  <TableCell className="text-right text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(n.created_at).toLocaleString()}
                  </TableCell>
                </TableRow>
              ))}
              {(!notifications || notifications.length === 0) && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-20 text-muted-foreground text-[10px] font-black uppercase tracking-widest">
                    <Bell className="h-10 w-10 mx-auto mb-4 opacity-10" />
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
