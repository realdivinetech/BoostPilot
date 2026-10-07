'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import GatewayConfigModal from '@/features/gateways/components/GatewayConfigModal';

interface GatewaysGridProps {
  gateways: any[];
  error?: any;
}

export default function GatewaysGrid({ gateways, error }: GatewaysGridProps) {
  const router = useRouter();
  const [selectedGateway, setSelectedGateway] = useState<any | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleConfigureClick = (gateway: any) => {
    setSelectedGateway(gateway);
    setIsModalOpen(true);
  };

  const handleModalClose = () => {
    setIsModalOpen(false);
    setSelectedGateway(null);
  };

  const handleUpdate = () => {
    router.refresh();
  };

  return (
    <div className="grid gap-6">
      {/* Error State */}
      {error && (
        <div className="border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/40 text-red-700 dark:text-red-300 p-4 rounded-lg" role="alert">
          <p className="font-medium">Error loading gateways</p>
          <p className="text-sm">{error.message}</p>
        </div>
      )}

      {/* Gateway Status Overview */}
      {!error && (!gateways || gateways.length === 0) ? (
        <div className="border-2 border-dashed border-muted-foreground/20 rounded-lg p-12 text-center">
          <p className="font-semibold text-muted-foreground">No gateways yet</p>
          <p className="text-sm text-muted-foreground/60 mt-1">Payment gateways will appear here once they are configured.</p>
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {gateways?.map(gateway => (
          <div key={gateway.id} className="border rounded-lg p-4 bg-card hover:shadow-lg transition-shadow">
            <div className="flex items-start justify-between mb-3">
              <div>
                <h3 className="font-semibold text-lg">{gateway.display_name}</h3>
                <p className="text-sm text-muted-foreground capitalize">{gateway.status}</p>
              </div>
              <span className={`px-2 py-1 rounded text-xs font-medium ${
                gateway.enabled
                  ? 'bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-400'
                  : 'bg-gray-100 text-gray-700 dark:bg-gray-500/15 dark:text-gray-300'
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

            <button 
              onClick={() => handleConfigureClick(gateway)}
              className="w-full text-sm bg-primary text-primary-foreground py-2 rounded hover:bg-primary/90 transition-colors"
            >
              Configure
            </button>
          </div>
        ))}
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

      {/* Modal */}
      {selectedGateway && (
        <GatewayConfigModal
          isOpen={isModalOpen}
          onClose={handleModalClose}
          gateway={selectedGateway}
          onUpdate={handleUpdate}
        />
      )}
    </div>
  );
}
