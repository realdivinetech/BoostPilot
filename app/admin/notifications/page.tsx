import { createClient } from '@/utils/supabase/server';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getAdminContext, canAccess } from '@/utils/auth';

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
    <div className="container mx-auto py-10">
      <h1 className="text-3xl font-bold mb-6">Notification Center</h1>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>ID</TableHead>
            <TableHead>User</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Payload</TableHead>
            <TableHead>Date</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {notifications?.map((n) => (
            <TableRow key={n.id}>
              <TableCell className="font-mono text-xs">{String(n.id).slice(0,8)}</TableCell>
              <TableCell>{n.user_id}</TableCell>
              <TableCell>{n.type}</TableCell>
              <TableCell>{n.status}</TableCell>
              <TableCell className="max-w-[300px] truncate">{JSON.stringify(n.payload)}</TableCell>
              <TableCell>{new Date(n.created_at).toLocaleString()}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
