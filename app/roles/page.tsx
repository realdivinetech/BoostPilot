import { createClient } from '@/utils/supabase/server'
import { getAdminContext } from '@/utils/auth'
import { addRole, removeRole, updateSelfPassword, updatePasswordByEmail } from './actions'

export default async function RolesPage() {
  const { role } = await getAdminContext()
  if (role !== 'owner') {
    return (
      <div className="container mx-auto py-16">
        <h1 className="text-3xl font-bold mb-2">Unauthorized</h1>
        <p>Only the Owner can manage roles.</p>
      </div>
    )
  }

  const supabase = createClient()
  const { data: roles } = await supabase
    .from('admin_roles')
    .select('email, role, created_at')
    .order('created_at', { ascending: false })

  return (
    <div className="container mx-auto py-12">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Admin Roles</h1>
        <p className="text-sm text-muted-foreground mt-1">Create, update, and manage admin accounts and permissions</p>
      </div>

      <div className="rounded-lg border bg-card p-6 mb-8 shadow-sm">
        <h2 className="text-xl font-semibold mb-1">Add or Update Role</h2>
        <p className="text-sm text-muted-foreground mb-4">Assign a role to an admin email and optionally set an initial password</p>
        <form action={addRole} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Email</label>
            <input
              name="email"
              type="email"
              required
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Role</label>
            <select
              name="role"
              required
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
            <label className="text-sm font-medium">Initial Password (optional)</label>
            <input
              name="password"
              type="text"
              placeholder="Set a starting password"
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div className="md:col-span-3 flex items-end justify-end">
            <button
              type="submit"
              className="bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-md text-sm font-medium"
            >
              Save Role
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-lg border bg-card p-6 mb-8 shadow-sm">
        <h2 className="text-xl font-semibold mb-1">Change My Password</h2>
        <p className="text-sm text-muted-foreground mb-4">Update your own admin password</p>
        <form action={updateSelfPassword} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2 md:col-span-2">
            <label className="text-sm font-medium">New Password</label>
            <input
              name="new_password"
              type="password"
              required
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div className="flex items-end justify-end">
            <button
              type="submit"
              className="bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-md text-sm font-medium"
            >
              Update
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-lg border bg-card p-6 shadow-sm">
        <h2 className="text-xl font-semibold mb-1">Change Admin Password</h2>
        <p className="text-sm text-muted-foreground mb-4">Update another admin’s password by email</p>
        <form action={updatePasswordByEmail} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Admin Email</label>
            <input
              name="email"
              type="email"
              required
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">New Password</label>
            <input
              name="new_password"
              type="text"
              required
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div className="flex items-end justify-end">
            <button
              type="submit"
              className="bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-md text-sm font-medium"
            >
              Update Password
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-lg border bg-card shadow-sm">
        <table className="w-full">
          <thead className="border-b">
            <tr>
              <th className="text-left p-3 text-sm font-medium">Email</th>
              <th className="text-left p-3 text-sm font-medium">Role</th>
              <th className="text-right p-3 text-sm font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {(roles || []).map((r) => (
              <tr key={r.email} className="border-b">
                <td className="p-3">{r.email}</td>
                <td className="p-3 capitalize">{r.role}</td>
                <td className="p-3 text-right">
                  <form action={removeRole}>
                    <input type="hidden" name="email" value={r.email} />
                    <button
                      type="submit"
                      className="px-3 py-2 text-sm rounded-md border hover:bg-red-100 text-red-600"
                    >
                      Remove
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
