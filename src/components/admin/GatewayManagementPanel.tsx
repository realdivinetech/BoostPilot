'use client';

import { useEffect, useState } from 'react';
import {
  getGatewayStatus,
  updateGatewayFees,
  toggleGateway,
  getGatewayAuditLog,
  setupGatewayPreset,
} from '@/features/gateways/actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { AlertCircle, Clock, TrendingUp } from 'lucide-react';

interface Gateway {
  id: string;
  name: string;
  display_name: string;
  status: string;
  enabled: boolean;
  fee_percentage: number;
  fixed_fee_cents: number;
  display_order: number;
  today_transactions: number;
  today_volume_usd: number;
  today_failed: number;
  daily_limit_cents: number;
  transaction_limit_cents: number;
  updated_at: string;
}

export function GatewayManagementPanel() {
  const [gateways, setGateways] = useState<Gateway[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFee, setEditFee] = useState<number>(0);
  const [_auditLogs, setAuditLogs] = useState<any[]>([]);
  const [selectedPreset, setSelectedPreset] = useState('standard');

  useEffect(() => {
    loadGateways();
  }, []);

  async function loadGateways() {
    setLoading(true);
    setLoadError(null);
    try {
      const result = await getGatewayStatus();
      if (result.success) {
        setGateways(result.gateways || []);
      } else {
        setLoadError('Could not load gateways. Please try again.');
      }
    } catch (error) {
      console.error('Failed to load gateways:', error);
      setLoadError('Could not load gateways. Please try again.');
    }
    setLoading(false);
  }

  async function handleToggleGateway(gatewayId: string, enabled: boolean) {
    const result = await toggleGateway(gatewayId, !enabled);
    if (result.success) {
      loadGateways();
    }
  }

  async function handleUpdateFees(gatewayId: string, newFee: number) {
    const result = await updateGatewayFees(gatewayId, newFee);
    if (result.success) {
      setEditingId(null);
      loadGateways();
    }
  }

  async function handleApplyPreset() {
    const result = await setupGatewayPreset(
      selectedPreset as 'heleket-only' | 'ton-only' | 'crypto-all' | 'heleket-ton' | 'standard'
    );
    if (result.success) {
      loadGateways();
    }
  }

  async function _loadAuditLogs() {
    const result = await getGatewayAuditLog();
    if (result.success) {
      setAuditLogs(result.logs || []);
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'enabled':
        return <Badge className="bg-green-500">Active</Badge>;
      case 'disabled':
        return <Badge variant="secondary">Disabled</Badge>;
      case 'maintenance':
        return <Badge className="bg-yellow-500">Maintenance</Badge>;
      case 'beta':
        return <Badge className="bg-blue-500">Beta</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const getTodayVolume = (cents: number) => {
    return `$${(cents / 100).toFixed(2)}`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8" role="status">
        <p>Loading gateways...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Quick Presets */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Configuration</CardTitle>
          <CardDescription>Apply predefined gateway configurations</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <Label htmlFor="gateway-preset">Configuration Preset</Label>
              <Select value={selectedPreset} onValueChange={setSelectedPreset}>
                <SelectTrigger id="gateway-preset" aria-label="Configuration preset">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="heleket-only">Heleket Only (Fiat)</SelectItem>
                  <SelectItem value="ton-only">TON Only (Crypto)</SelectItem>
                  <SelectItem value="heleket-ton">Heleket + TON</SelectItem>
                  <SelectItem value="standard">Standard (Heleket + TON + ETH + Polygon)</SelectItem>
                  <SelectItem value="crypto-all">All Crypto Networks</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleApplyPreset}>Apply Preset</Button>
          </div>
          <p className="text-sm text-muted-foreground">
            Presets automatically enable/disable gateways and configure recommended settings.
          </p>
        </CardContent>
      </Card>

      {/* Gateways Table */}
      <Card>
        <CardHeader>
          <CardTitle>Payment Gateways</CardTitle>
          <CardDescription>Manage payment methods and fees</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Gateway</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Enabled</TableHead>
                  <TableHead>Fee</TableHead>
                  <TableHead>Today</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadError && (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center text-sm text-red-500">
                      {loadError}
                    </TableCell>
                  </TableRow>
                )}
                {!loadError && gateways.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="py-12 text-center">
                      <p className="font-medium">No gateways configured</p>
                      <p className="text-sm text-muted-foreground mt-1">Apply a preset above to set up payment gateways.</p>
                    </TableCell>
                  </TableRow>
                )}
                {gateways.map((gateway) => (
                  <TableRow key={gateway.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{gateway.display_name}</p>
                        <p className="text-xs text-muted-foreground">{gateway.name}</p>
                      </div>
                    </TableCell>
                    <TableCell>{getStatusBadge(gateway.status)}</TableCell>
                    <TableCell>
                      <Switch
                        checked={gateway.enabled}
                        aria-label={`Enable ${gateway.display_name}`}
                        onCheckedChange={(_checked) =>
                          handleToggleGateway(gateway.id, gateway.enabled)
                        }
                      />
                    </TableCell>
                    <TableCell>
                      {editingId === gateway.id ? (
                        <div className="flex gap-2">
                          <Input
                            type="number"
                            min="0"
                            max="100"
                            step="0.1"
                            aria-label={`Fee percentage for ${gateway.display_name}`}
                            value={editFee}
                            onChange={(e) => setEditFee(parseFloat(e.target.value))}
                            className="w-20"
                          />
                          <Button
                            size="sm"
                            onClick={() => handleUpdateFees(gateway.id, editFee)}
                          >
                            Save
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <div>
                          <p className="font-medium">{gateway.fee_percentage.toFixed(2)}%</p>
                          {gateway.fixed_fee_cents > 0 && (
                            <p className="text-xs text-muted-foreground">
                              + ${(gateway.fixed_fee_cents / 100).toFixed(2)} fixed
                            </p>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setEditingId(gateway.id);
                              setEditFee(gateway.fee_percentage);
                            }}
                          >
                            Edit
                          </Button>
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <div className="flex items-center gap-1">
                          <TrendingUp className="w-4 h-4" />
                          <span>{getTodayVolume(gateway.today_volume_usd)}</span>
                        </div>
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <Clock className="w-4 h-4" />
                          <span>{gateway.today_transactions} txs</span>
                        </div>
                        {gateway.today_failed > 0 && (
                          <div className="flex items-center gap-1 text-red-500">
                            <AlertCircle className="w-4 h-4" />
                            <span>{gateway.today_failed} failed</span>
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          // Could open detailed settings modal
                          console.log('Settings for', gateway.id);
                        }}
                      >
                        Settings
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Info Box */}
      <Card className="bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900">
        <CardHeader>
          <CardTitle className="text-base">Gateway Control Guide</CardTitle>
        </CardHeader>
        <CardContent className="text-sm space-y-2">
          <p>
            <strong>Enable/Disable:</strong> Toggle to show/hide gateways from users.
          </p>
          <p>
            <strong>Fees:</strong> Set percentage and fixed fees. Users pay this on top of
            transaction amount.
          </p>
          <p>
            <strong>Presets:</strong> Quickly configure multiple gateways at once for common
            scenarios.
          </p>
          <p>
            <strong>Limits:</strong> Daily and monthly limits prevent large transaction volumes
            from single gateway.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
