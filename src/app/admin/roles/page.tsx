import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getAdminContext } from '@/lib/auth'

export const dynamic = 'force-dynamic';

import { addRole, removeRole, updateSelfPassword, updatePasswordByEmail } from '@/features/users/role-actions'
import AdminPageShell from '@/features/admin/components/AdminPageShell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Shield, Key, UserPlus, Trash2 } from 'lucide-react'

export default async function RolesPage() {
  const { role } = await getAdminContext()
  if (role !== 'owner') {
    return (
      <div className="container mx-auto py-16 text-center">
        <Shield className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-20" />
        <h1 className="text-3xl font-bold mb-2">Unauthorized</h1>
        <p className="text-muted-foreground">Only the Owner can manage roles.</p>
      </div>
    )
  }

  const supabase = createClient()
  let { data: roles, error } = await supabase
    .from('admin_roles')
    .select('email, role, created_at')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Database error fetching admin roles:', error)
    if (role === 'owner') {
      const { data: adminRoles, error: adminError } = await createAdminClient()
        .from('admin_roles')
        .select('email, role, created_at')
        .order('created_at', { ascending: false })
      
      if (adminError) {
        console.error('Admin client also failed to fetch roles:', adminError)
      } else {
        roles = adminRoles
      }
    }
  }

  return (
    <AdminPageShell
      title="Admin Roles"
      subtitle="Manage team permissions and security settings."
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Management Forms */}
        <div className="lg:col-span-1 space-y-6">
          <div className="rounded-xl border bg-card p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <UserPlus className="h-4 w-4 text-blue-500" />
              <h2 className="text-sm font-black uppercase tracking-widest">Add / Update Role</h2>
            </div>
            <form action={addRole} className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Email</label>
                <Input name="email" type="email" required placeholder="admin@example.com" className="rounded-xl" />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Role</label>
                <select
                  name="role"
                  required
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="owner">Owner</option>
                  <option value="admin">Admin</option>
                  <option value="moderator">Moderator</option>
                  <option value="support">Support</option>
                  <option value="finance">Finance</option>
                  <option value="analyst">Analyst</option>
                  <option value="viewer">Viewer</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Password (optional)</label>
                <Input name="password" type="text" placeholder="Initial password" className="rounded-xl" />
              </div>
              <Button type="submit" className="w-full rounded-xl font-black uppercase tracking-widest">Save Role</Button>
            </form>
          </div>

          <div className="rounded-xl border bg-card p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <Key className="h-4 w-4 text-amber-500" />
              <h2 className="text-sm font-black uppercase tracking-widest">Security</h2>
            </div>
            <div className="space-y-6">
              <form action={updateSelfPassword} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Change My Password</label>
                  <Input name="new_password" type="password" required placeholder="New password" className="rounded-xl" />
                </div>
                <Button type="submit" variant="outline" className="w-full rounded-xl font-black uppercase tracking-widest text-[10px]">Update My Pass</Button>
              </form>

              <div className="border-t pt-6">
                <form action={updatePasswordByEmail} className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Reset User Password</label>
                    <Input name="email" type="email" required placeholder="User email" className="rounded-xl mb-2" />
                    <Input name="new_password" type="text" required placeholder="New password" className="rounded-xl" />
                  </div>
                  <Button type="submit" variant="outline" className="w-full rounded-xl font-black uppercase tracking-widest text-[10px]">Reset User Pass</Button>
                </form>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Roles Table */}
        <div className="lg:col-span-2">
          <div className="rounded-xl border bg-card overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="font-black uppercase text-[10px] tracking-widest">Admin</TableHead>
                    <TableHead className="font-black uppercase text-[10px] tracking-widest">Role</TableHead>
                    <TableHead className="font-black uppercase text-[10px] tracking-widest text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(roles || []).map((r) => (
                    <TableRow key={r.email} className="group">
                      <TableCell className="font-bold py-4">{r.email}</TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest ${
                          r.role === 'owner' ? 'bg-blue-500/10 text-blue-500' :
                          r.role === 'admin' ? 'bg-purple-500/10 text-purple-500' :
                          'bg-muted text-muted-foreground'
                        }`}>
                          {r.role}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <form action={removeRole}>
                          <input type="hidden" name="email" value={r.email} />
                          <Button
                            type="submit"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-500/10 opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </form>
                      </TableCell>
                    </TableRow>
                  ))}
                  {(!roles || roles.length === 0) && (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center py-20 text-muted-foreground text-[10px] font-black uppercase tracking-widest">
                        No admin roles found
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>
      </div>
    </AdminPageShell>
  )
}
