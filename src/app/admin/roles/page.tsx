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
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Management Forms */}
        <div className="lg:col-span-1 space-y-8">
          <div className="rounded-2xl border bg-card p-8 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <UserPlus className="h-5 w-5 text-blue-500" />
              <h2 className="text-base font-black uppercase tracking-widest">Add / Update Role</h2>
            </div>
            <form action={addRole} className="space-y-5">
              <div className="space-y-2">
                <label className="text-[12px] font-black uppercase tracking-widest text-muted-foreground ml-1">Email</label>
                <Input name="email" type="email" required placeholder="admin@example.com" className="h-12 rounded-xl text-[15px] px-4" />
              </div>
              <div className="space-y-2">
                <label className="text-[12px] font-black uppercase tracking-widest text-muted-foreground ml-1">Role</label>
                <select
                  name="role"
                  required
                  className="flex h-12 w-full rounded-xl border border-input bg-background px-4 py-2 text-[15px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all"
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
                <label className="text-[12px] font-black uppercase tracking-widest text-muted-foreground ml-1">Password (optional)</label>
                <Input name="password" type="text" placeholder="Initial password" className="h-12 rounded-xl text-[15px] px-4" />
              </div>
              <Button type="submit" className="w-full h-12 rounded-xl font-black uppercase tracking-widest text-[13px] shadow-lg shadow-blue-500/20">Save Role</Button>
            </form>
          </div>

          <div className="rounded-2xl border bg-card p-8 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <Key className="h-5 w-5 text-amber-500" />
              <h2 className="text-base font-black uppercase tracking-widest">Security</h2>
            </div>
            <div className="space-y-8">
              <form action={updateSelfPassword} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-[12px] font-black uppercase tracking-widest text-muted-foreground ml-1">Change My Password</label>
                  <Input name="new_password" type="password" required placeholder="New password" className="h-12 rounded-xl text-[15px] px-4" />
                </div>
                <Button type="submit" variant="outline" className="w-full h-12 rounded-xl font-black uppercase tracking-widest text-[11px]">Update My Pass</Button>
              </form>

              <div className="border-t border-white/5 pt-8">
                <form action={updatePasswordByEmail} className="space-y-5">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-[12px] font-black uppercase tracking-widest text-muted-foreground ml-1">Reset User Password</label>
                      <Input name="email" type="email" required placeholder="User email" className="h-12 rounded-xl text-[15px] px-4" />
                    </div>
                    <Input name="new_password" type="text" required placeholder="New password" className="h-12 rounded-xl text-[15px] px-4" />
                  </div>
                  <Button type="submit" variant="outline" className="w-full h-12 rounded-xl font-black uppercase tracking-widest text-[11px]">Reset User Pass</Button>
                </form>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Roles Table */}
        <div className="lg:col-span-2">
          <div className="rounded-2xl border bg-card overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="h-14">
                    <TableHead className="px-6 font-black uppercase text-[12px] tracking-widest">Admin</TableHead>
                    <TableHead className="px-6 font-black uppercase text-[12px] tracking-widest">Role</TableHead>
                    <TableHead className="px-6 font-black uppercase text-[12px] tracking-widest text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(roles || []).map((r) => (
                    <TableRow key={r.email} className="group hover:bg-white/[0.02] transition-colors">
                      <TableCell className="px-6 font-bold py-6 text-[15px]">{r.email}</TableCell>
                      <TableCell className="px-6">
                        <span className={`inline-flex items-center px-3.5 py-1.5 rounded-full text-[12px] font-black uppercase tracking-widest ${
                          r.role === 'owner' ? 'bg-blue-500/10 text-blue-500 border border-blue-500/20' :
                          r.role === 'admin' ? 'bg-purple-500/10 text-purple-500 border border-purple-500/20' :
                          'bg-muted text-muted-foreground border border-white/5'
                        }`}>
                          {r.role}
                        </span>
                      </TableCell>
                      <TableCell className="px-6 text-right">
                        <form action={removeRole}>
                          <input type="hidden" name="email" value={r.email} />
                          <Button
                            type="submit"
                            variant="ghost"
                            size="icon"
                            className="h-10 w-10 text-red-500 hover:text-red-600 hover:bg-red-500/10 opacity-0 group-hover:opacity-100 transition-opacity rounded-xl"
                          >
                            <Trash2 className="h-5 w-5" />
                          </Button>
                        </form>
                      </TableCell>
                    </TableRow>
                  ))}
                  {(!roles || roles.length === 0) && (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center py-24 text-muted-foreground text-[12px] font-black uppercase tracking-widest">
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
