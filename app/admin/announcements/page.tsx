import { createClient } from '@/utils/supabase/server';
import { Bell, Plus, Trash2, Edit, Megaphone } from 'lucide-react';
import { getAdminContext, canAccess } from '@/utils/auth';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';

export default async function AnnouncementsPage() {
  const supabase = createClient();
  const { role, user } = await getAdminContext();
  
  if (!user || !canAccess(role, 'announcements')) {
    return (
      <div className="container mx-auto py-10 text-center">
        <h1 className="text-3xl font-bold mb-4 text-red-500">Access Denied</h1>
        <p>You do not have permission to manage announcements.</p>
        <Button asChild className="mt-4">
          <Link href="/admin">Return to Dashboard</Link>
        </Button>
      </div>
    );
  }

  const { data: announcements, error } = await supabase
    .from('announcements')
    .select('*')
    .order('created_at', { ascending: false });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tight">Announcements</h1>
          <p className="text-sm text-muted-foreground">Manage notifications for the mini app.</p>
        </div>
        <Button className="gap-2">
          <Plus className="h-4 w-4" /> New Announcement
        </Button>
      </div>

      <div className="grid gap-4">
        {announcements?.length === 0 ? (
          <div className="text-center py-20 bg-muted/50 rounded-xl border-2 border-dashed">
            <Megaphone className="h-12 w-12 text-muted-foreground/20 mx-auto mb-4" />
            <h3 className="font-bold text-muted-foreground">No announcements yet</h3>
            <p className="text-sm text-muted-foreground mb-4">Create your first update for mini app users.</p>
            <Button variant="outline" className="gap-2">
              <Plus className="h-4 w-4" /> Create Announcement
            </Button>
          </div>
        ) : (
          announcements?.map((ann) => (
            <div key={ann.id} className="p-5 bg-card border rounded-xl flex items-center justify-between group">
              <div className="flex items-start gap-4">
                <div className={`mt-1 p-2 rounded-lg ${
                  ann.type === 'promotion' ? 'bg-blue-500/10 text-blue-500' : 
                  ann.type === 'warning' ? 'bg-amber-500/10 text-amber-500' :
                  'bg-muted text-muted-foreground'
                }`}>
                  <Bell className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-bold text-lg">{ann.title}</h3>
                    <Badge variant={ann.is_active ? 'default' : 'secondary'} className="uppercase text-[10px] font-black">
                      {ann.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                    <Badge variant="outline" className="uppercase text-[10px] font-black">
                      {ann.type}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2 max-w-2xl">{ann.content}</p>
                  <div className="mt-2 text-[10px] font-medium text-muted-foreground uppercase tracking-widest">
                    Created {new Date(ann.created_at).toLocaleDateString()} • Updated {new Date(ann.updated_at).toLocaleDateString()}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <Edit className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-500/10">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
