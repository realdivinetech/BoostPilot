import { createClient } from '@/utils/supabase/server'
import { getAdminContext } from '@/utils/auth'
import { addRole, removeRole } from './actions'

export default async function RolesPage() {
  const { role } = await getAdminContext()
  if (role !== 'owner') {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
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
    <div className="container mx-auto py-10">
      <h1 className="text-3xl font-bold mb-6">Admin Roles</h1>

      <div className="rounded-md border p-4 mb-6">
        <h2 className="text-lg font-semibold mb-3">Add or Update Role</h2>
        <form action={addRole} className="grid grid-cols-3 gap-4">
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
          <div className="flex items-end">
            <button
              type="submit"
              className="bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-md text-sm font-medium"
            >
              Save Role
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-md border">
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
