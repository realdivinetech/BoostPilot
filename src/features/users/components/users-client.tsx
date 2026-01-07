'use client';

import { useState } from 'react';
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from '@/components/ui/button';
import { Edit, Ban, CheckCircle, X, Search } from 'lucide-react';
import { updateUser, toggleBlockUser } from '@/features/users/actions';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { useCurrency } from '@/features/admin/context/CurrencyContext';

interface User {
  id: string;
  telegram_id: number;
  username: string;
  first_name: string;
  last_name: string;
  balance: number;
  spent_balance: number;
  currency: string;
  loyalty_tier: string;
  is_blocked: boolean;
  last_seen: string;
  created_at: string;
}

interface FXRate {
  target_currency: string;
  rate: number;
}

interface UsersClientProps {
  initialUsers: User[];
  fxRates: FXRate[];
}

export default function UsersClient({ initialUsers, fxRates }: UsersClientProps) {
  const { currency: adminCurrency } = useCurrency();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [formData, setFormData] = useState<Partial<User>>({});
  const [loading, setLoading] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustCurrency, setAdjustCurrency] = useState('USD');

  const filteredUsers = initialUsers.filter(u => 
    (u.username?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
    (u.first_name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
    (u.last_name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
    u.telegram_id.toString().includes(searchQuery)
  );

  const getConvertedBalance = (user: User) => {
    if (user.currency === 'USD') return user.balance;
    const rate = fxRates.find(r => r.target_currency === user.currency)?.rate || 1;
    return user.balance * rate;
  };

  const getAmountInAdminCurrency = (amountUSD: number) => {
    if (adminCurrency === 'USD') return amountUSD;
    const targetRate = fxRates.find(r => r.target_currency === adminCurrency)?.rate || 1;
    return amountUSD * targetRate;
  };

  const handleApplyAdjustment = () => {
    const amount = parseFloat(adjustAmount);
    if (isNaN(amount) || amount === 0) return;

    // Convert adjustment amount to USD (Base Storage)
    let amountInUSD = amount;

    if (adjustCurrency !== 'USD') {
      const rate = fxRates.find(r => r.target_currency === adjustCurrency)?.rate || 1;
      amountInUSD = amount / rate;
    }

    // Now convert USD to whatever the form is currently showing (which is user's display currency)
    const displayCurrency = formData.currency || currentUser?.currency || 'USD';
    let amountInDisplay = amountInUSD;
    if (displayCurrency !== 'USD') {
      const rate = fxRates.find(r => r.target_currency === displayCurrency)?.rate || 1;
      amountInDisplay = amountInUSD * rate;
    }

    setFormData(prev => ({
      ...prev,
      balance: parseFloat(((prev.balance || 0) + amountInDisplay).toFixed(2))
    }));
    setAdjustAmount('');
  };

  const handleOpenEdit = (user: User) => {
    setCurrentUser(user);
    setAdjustAmount('');
    setAdjustCurrency('USD');
    setError(null);
    // When opening edit, we show the balance in their preferred currency
    setFormData({
      balance: parseFloat(getConvertedBalance(user).toFixed(2)),
      loyalty_tier: user.loyalty_tier,
      currency: user.currency
    });
    setIsModalOpen(true);
  };

  const handleToggleBlock = async (user: User) => {
    if (confirm(`Are you sure you want to ${user.is_blocked ? 'unblock' : 'block'} this user?`)) {
      try {
        setLoading(true);
        await toggleBlockUser(user.id, !user.is_blocked);
        (window as any)?.bpToast?.show?.(`User ${user.is_blocked ? 'unblocked' : 'blocked'} successfully`, 'success');
      } catch (e: any) {
        console.error('Toggle Block Error:', e);
        (window as any)?.bpToast?.show?.(e.message || 'Failed to update user', 'error');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setLoading(true);
    setError(null);
    try {
      // Normalize balance to USD before saving (Base Storage is now USD)
      const dataToSave = { ...formData };
      const currentCurrency = formData.currency || currentUser.currency || 'USD';
      
      if (currentCurrency !== 'USD') {
        const rate = fxRates.find(r => r.target_currency === currentCurrency)?.rate || 1;
        const balanceUSD = (formData.balance || 0) / rate;
        dataToSave.balance = parseFloat(balanceUSD.toFixed(2));
      }

      await updateUser(currentUser.id, dataToSave);
      
      // Success feedback
      (window as any)?.bpToast?.show?.('User updated successfully', 'success');
      setIsModalOpen(false);
    } catch (e: any) {
      console.error('Update User Error:', e);
      const msg = e.message || 'Failed to save user';
      setError(msg);
      (window as any)?.bpToast?.show?.(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminPageShell 
      title="Users" 
      actions={
        <div className="relative w-full md:w-56">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            placeholder="Search users..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-8 bg-muted/50 border border-white/5 rounded-md pl-9 pr-3 text-[11px] font-medium focus:ring-1 focus:ring-blue-500 transition-all outline-none"
          />
        </div>
      }
    >
      <div className="border border-white/5 rounded-lg bg-card/50 overflow-hidden backdrop-blur-sm">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow className="border-white/5 hover:bg-transparent">
                <TableHead className="font-black uppercase text-[11px] tracking-widest py-3 px-3">User</TableHead>
                <TableHead className="font-black uppercase text-[11px] tracking-widest hidden sm:table-cell py-3 px-3">Telegram ID</TableHead>
                <TableHead className="font-black uppercase text-[11px] tracking-widest py-3 px-3">Balance</TableHead>
                <TableHead className="font-black uppercase text-[11px] tracking-widest hidden md:table-cell py-3 px-3">Tier</TableHead>
                <TableHead className="font-black uppercase text-[11px] tracking-widest py-3 px-3">Status</TableHead>
                <TableHead className="font-black uppercase text-[11px] tracking-widest text-right py-3 px-3">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isInitialLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i} className="border-white/5">
                    <TableCell className="py-3 px-3"><div className="h-6 w-24 bg-white/5 animate-pulse rounded" /></TableCell>
                    <TableCell className="py-3 px-3 hidden sm:table-cell"><div className="h-4 w-16 bg-white/5 animate-pulse rounded" /></TableCell>
                    <TableCell className="py-3 px-3"><div className="h-4 w-12 bg-white/5 animate-pulse rounded" /></TableCell>
                    <TableCell className="py-3 px-3 hidden md:table-cell"><div className="h-4 w-10 bg-white/5 animate-pulse rounded" /></TableCell>
                    <TableCell className="py-3 px-3"><div className="h-4 w-12 bg-white/5 animate-pulse rounded" /></TableCell>
                    <TableCell className="py-3 px-3"><div className="h-6 w-12 bg-white/5 animate-pulse rounded ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12 text-[11px] font-bold text-muted-foreground uppercase tracking-widest">
                    No users found
                  </TableCell>
                </TableRow>
              ) : filteredUsers.map((user) => (
                <TableRow key={user.id} className="group border-white/5 hover:bg-white/5 transition-colors">
                  <TableCell className="py-2.5 px-3">
                    <div className="flex flex-col">
                      <span className="font-bold whitespace-nowrap text-[12px] tracking-tight">
                        {user.first_name || user.last_name 
                          ? `${user.first_name || ''} ${user.last_name || ''}`.trim() 
                          : 'Anonymous'}
                      </span>
                      <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">@{user.username || 'N/A'}</span>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-[11px] text-muted-foreground hidden sm:table-cell py-2.5 px-3">{user.telegram_id}</TableCell>
                  <TableCell className="font-bold whitespace-nowrap text-[12px] py-2.5 px-3">
                    <div className="flex flex-col">
                      <div className="flex items-center gap-1">
                        <span className="text-blue-500 font-black text-[10px] uppercase">{adminCurrency}</span>
                        <span>{getAmountInAdminCurrency(user.balance).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                      {adminCurrency !== user.currency && (
                        <span className="text-[9px] text-muted-foreground font-bold uppercase tracking-widest">
                          {user.currency} {getConvertedBalance(user).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell py-2.5 px-3">
                    <Badge variant="outline" className={`uppercase text-[10px] font-black px-1.5 py-0 h-4 border-white/10 ${
                      user.loyalty_tier === 'gold' ? 'text-yellow-500 border-yellow-500/20 bg-yellow-500/5' : 
                      user.loyalty_tier === 'silver' ? 'text-slate-400 border-slate-400/20 bg-slate-400/5' : 
                      'text-orange-700 border-orange-700/20 bg-orange-700/5'
                    }`}>
                      {user.loyalty_tier}
                    </Badge>
                  </TableCell>
                  <TableCell className="py-2.5 px-3">
                    {user.is_blocked ? (
                      <Badge variant="destructive" className="uppercase text-[10px] font-black px-1.5 py-0 h-4">Blocked</Badge>
                    ) : (
                      <Badge variant="default" className="uppercase text-[10px] font-black px-1.5 py-0 h-4 bg-green-500/10 text-green-500 border-green-500/20 hover:bg-green-500/20">Active</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right py-1.5 px-3">
                    <div className="flex justify-end gap-0.5 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                      <Button onClick={() => handleOpenEdit(user)} variant="ghost" size="icon" className="h-4.5 w-4.5 hover:bg-white/10">
                        <Edit className="h-2 w-2" />
                      </Button>
                      <Button 
                        onClick={() => handleToggleBlock(user)} 
                        variant="ghost" 
                        size="icon" 
                        className={`h-4.5 w-4.5 hover:bg-white/10 ${user.is_blocked ? 'text-green-500' : 'text-red-500'}`}
                      >
                        {user.is_blocked ? <CheckCircle className="h-2 w-2" /> : <Ban className="h-2 w-2" />}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-background w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-[320px] sm:rounded-xl shadow-2xl flex flex-col overflow-hidden border-none sm:border border-white/10 animate-in slide-in-from-bottom-4 duration-300">
            <div className="flex justify-between items-center p-3 sm:p-4 border-b border-white/5 bg-muted/30">
              <div>
                <h2 className="text-sm font-black uppercase tracking-tight">Edit User</h2>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5">Manage user status and balance</p>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)} 
                className="p-1 hover:bg-white/10 rounded-full transition-all active:scale-90"
              >
                <X size={14} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-3">
              {error && (
                <div className="p-2 bg-red-500/10 border border-red-500/20 rounded-md flex items-start gap-2 animate-in fade-in zoom-in duration-200">
                  <div className="w-3 h-3 rounded-full border-2 border-red-500 mt-0.5 shrink-0" />
                  <p className="text-[9px] font-bold text-red-500 leading-tight">{error}</p>
                </div>
              )}
              <div className="space-y-1">
                <label className="text-[8px] font-black uppercase tracking-widest text-muted-foreground ml-1">Balance ({currentUser?.currency})</label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    step="0.01"
                    name="balance"
                    value={formData.balance || 0}
                    onChange={(e) => setFormData(prev => ({ ...prev, balance: parseFloat(e.target.value) }))}
                    className="flex-1 h-8 bg-muted/50 border border-white/5 rounded-md px-2.5 text-[11px] font-medium focus:ring-1 focus:ring-blue-500 transition-all outline-none"
                  />
                  <select
                    value={formData.currency || currentUser?.currency || 'USD'}
                    onChange={(e) => {
                      const newCurrency = e.target.value;
                      const oldCurrency = formData.currency || currentUser?.currency || 'USD';
                      
                      let balanceUSD = formData.balance || 0;
                      if (oldCurrency !== 'USD') {
                        const oldRate = fxRates.find(r => r.target_currency === oldCurrency)?.rate || 1;
                        balanceUSD = balanceUSD / oldRate;
                      }

                      let newBalance = balanceUSD;
                      if (newCurrency !== 'USD') {
                        const newRate = fxRates.find(r => r.target_currency === newCurrency)?.rate || 1;
                        newBalance = balanceUSD * newRate;
                      }

                      setFormData(prev => ({ 
                        ...prev, 
                        currency: newCurrency,
                        balance: parseFloat(newBalance.toFixed(2))
                      }));
                    }}
                    className="w-20 h-8 bg-muted/50 border border-white/5 rounded-md px-1.5 text-[9px] font-black uppercase tracking-widest focus:ring-1 focus:ring-blue-500 transition-all outline-none appearance-none"
                  >
                    <option value="USD">USD</option>
                    {fxRates.map(rate => (
                      <option key={rate.target_currency} value={rate.target_currency}>{rate.target_currency}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Quick Adjustment */}
              <div className="space-y-1 pb-1">
                <div className="flex justify-between items-center ml-1">
                  <label className="text-[8px] font-black uppercase tracking-widest text-muted-foreground">Quick Adjustment</label>
                  <span className="text-[7px] font-bold text-muted-foreground/60 uppercase tracking-tighter">Use negative values to deduct</span>
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Amount (+/-)..."
                    value={adjustAmount}
                    onChange={(e) => setAdjustAmount(e.target.value)}
                    className="flex-1 h-8 bg-muted/50 border border-white/5 rounded-md px-2.5 text-[11px] font-medium focus:ring-1 focus:ring-blue-500 transition-all outline-none"
                  />
                  <select
                    value={adjustCurrency}
                    onChange={(e) => setAdjustCurrency(e.target.value)}
                    className="w-20 h-8 bg-muted/50 border border-white/5 rounded-md px-1.5 text-[9px] font-black uppercase tracking-widest focus:ring-1 focus:ring-blue-500 transition-all outline-none appearance-none"
                  >
                    <option value="USD">USD</option>
                    {fxRates.map(rate => (
                      <option key={rate.target_currency} value={rate.target_currency}>{rate.target_currency}</option>
                    ))}
                  </select>
                  <Button 
                    type="button"
                    onClick={handleApplyAdjustment}
                    variant="outline"
                    className="h-8 px-2 text-[8px] font-black uppercase border-white/10 hover:bg-white/5 active:scale-95"
                  >
                    Apply
                  </Button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[8px] font-black uppercase tracking-widest text-muted-foreground ml-1">Loyalty Tier</label>
                <select
                  name="loyalty_tier"
                  value={formData.loyalty_tier || 'bronze'}
                  onChange={(e) => setFormData(prev => ({ ...prev, loyalty_tier: e.target.value }))}
                  className="w-full h-8 bg-muted/50 border border-white/5 rounded-md px-2.5 text-[11px] font-medium focus:ring-1 focus:ring-blue-500 transition-all outline-none appearance-none"
                >
                  <option value="bronze">Bronze</option>
                  <option value="silver">Silver</option>
                  <option value="gold">Gold (Premium)</option>
                </select>
              </div>
              <div className="pt-2 flex gap-1.5">
                <Button 
                  type="button" 
                  variant="ghost" 
                  onClick={() => setIsModalOpen(false)} 
                  className="flex-1 h-8 rounded-md font-black uppercase tracking-widest text-[9px]"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={loading} 
                  className="flex-1 h-8 px-4 rounded-md font-black uppercase tracking-widest text-[9px] shadow-lg shadow-blue-600/10"
                >
                  {loading ? 'Saving...' : 'Update'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminPageShell>
  );
}
