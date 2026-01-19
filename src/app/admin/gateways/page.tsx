import { getAdminContext, canAccess } from '@/lib/auth';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export default async function GatewaysPage() {
  const { user, role } = await getAdminContext();

  if (!user || !canAccess(role, 'gateways')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <a className="underline" href="/login">sign in</a> as an admin.</p>
      </div>
    );
  }

  const adminSupabase = createAdminClient();
  
  const { data: gateways, error } = await adminSupabase
    .from('gateway_status_view')
    .select('*')
    .order('display_order');

  return (
    <AdminPageShell title="Payment Gateways" description="Manage payment methods and crypto networks">
      <div className="grid gap-6">
        {/* Gateway Status Overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {gateways?.map(gateway => (
            <div key={gateway.id} className="border rounded-lg p-4 bg-card hover:shadow-lg transition-shadow">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-lg">{gateway.display_name}</h3>
                  <p className="text-sm text-muted-foreground capitalize">{gateway.status}</p>
                </div>
                <span className={`px-2 py-1 rounded text-xs font-medium ${
                  gateway.enabled ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                }`}>
                  {gateway.enabled ? 'Enabled' : 'Disabled'}
                </span>
              </div>

              <div className="space-y-2 mb-4">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Fee:</span>
                  <span className="font-medium">{gateway.fee_percentage}%</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Today Volume:</span>
                  <span className="font-medium">${((gateway.today_volume_usd || 0) / 100).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Transactions:</span>
                  <span className="font-medium">{gateway.today_transactions || 0}</span>
                </div>
              </div>

              <button className="w-full text-sm bg-primary text-primary-foreground py-2 rounded hover:bg-primary/90">
                Configure
              </button>
            </div>
          ))}
        </div>

        {/* Error State */}
        {error && (
          <div className="border border-red-200 bg-red-50 text-red-700 p-4 rounded-lg">
            <p className="font-medium">Error loading gateways</p>
            <p className="text-sm">{error.message}</p>
          </div>
        )}

        {/* Documentation */}
        <div className="border rounded-lg p-6 bg-muted/50">
          <h3 className="font-semibold mb-3">Gateway Management</h3>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>• <strong>Enable/Disable:</strong> Control which payment methods users see</li>
            <li>• <strong>Set Fees:</strong> Configure transaction fees for each gateway</li>
            <li>• <strong>Manage Limits:</strong> Set daily/monthly transaction limits</li>
            <li>• <strong>View Stats:</strong> Monitor transaction volume and success rates</li>
          </ul>
        </div>
      </div>
    </AdminPageShell>
  );
}
