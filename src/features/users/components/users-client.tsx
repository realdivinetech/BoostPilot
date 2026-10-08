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
import { type AdminRole, canEditUsers } from '@/lib/auth-shared';
import { ClientPortal } from '@/components/ui/client-portal';
import { useModalDismiss } from '@/components/use-modal-dismiss';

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
  referral_count?: number;
  total_referral_invested_usd?: number;
}

interface FXRate {
  target_currency: string;
  rate: number;
  spread_pct?: number;
}

interface UsersClientProps {
  initialUsers: User[];
  fxRates: FXRate[];
  adminRole: AdminRole | null;
}

export default function UsersClient({ initialUsers, fxRates, adminRole }: UsersClientProps) {
  const { currency: adminCurrency } = useCurrency();
  const canEdit = canEditUsers(adminRole);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [formData, setFormData] = useState<Partial<User>>({});
  const [loading, setLoading] = useState(false);
  const [isInitialLoading, _setIsInitialLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustCurrency, setAdjustCurrency] = useState('USD');

  const closeEditModal = () => setIsModalOpen(false);
  const modalRef = useModalDismiss<HTMLDivElement>(isModalOpen, closeEditModal);

  const filteredUsers = initialUsers.filter(u => 
    (u.username?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
    (u.first_name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
    (u.last_name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
    (u.id?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
    (u.telegram_id?.toString() || '').includes(searchQuery)
  );

  const getRate = (currency: string) => fxRates.find(r => r.target_currency === currency);
  const getEffectiveRate = (currency: string) => {
    const rateData = getRate(currency);
    if (!rateData || !rateData.rate) return 1;
    const spreadMultiplier = 1 + (Number(rateData.spread_pct || 0) / 100);
    return rateData.rate * spreadMultiplier;
  };

  const getConvertedBalance = (user: User) => {
    if (user.currency === 'USD') return user.balance;
    const rateData = getRate(user.currency);
    if (!rateData) return user.balance;
    const spreadMultiplier = 1 + (Number(rateData.spread_pct || 0) / 100);
    return user.balance * rateData.rate * spreadMultiplier;
  };

  const getAmountInAdminCurrency = (amountUSD: number) => {
    if (adminCurrency === 'USD') return amountUSD;
    const rateData = fxRates.find(r => r.target_currency === adminCurrency);
    if (!rateData) return amountUSD;
    const spreadMultiplier = 1 + (Number(rateData.spread_pct || 0) / 100);
    return amountUSD * rateData.rate * spreadMultiplier;
  };

  const handleApplyAdjustment = () => {
    const amount = parseFloat(adjustAmount);
    if (isNaN(amount) || amount === 0) return;

    // Convert adjustment amount to USD (Base Storage)
    let amountInUSD = amount;

    if (adjustCurrency !== 'USD') {
      const rate = getRate(adjustCurrency)?.rate || 1;
      amountInUSD = amount / rate;
    }

    // Convert USD to the form's display currency using the SAME effective rate
    // handleSubmit divides by, so the stored USD delta matches what the admin typed.
    const displayCurrency = formData.currency || currentUser?.currency || 'USD';
    let amountInDisplay = amountInUSD;
    if (displayCurrency !== 'USD') {
      amountInDisplay = amountInUSD * getEffectiveRate(displayCurrency);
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
        const rateData = fxRates.find(r => r.target_currency === currentCurrency);
        const rate = rateData?.rate || 1;
        const spread = Number(rateData?.spread_pct || 0) / 100;
        const effectiveRate = rate * (1 + spread);
        const balanceUSD = (formData.balance || 0) / effectiveRate;
        dataToSave.balance = parseFloat(balanceUSD.toFixed(6)); // More precision for USD canonical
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
        <div className="relative w-full md:w-80">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <input
            placeholder="Search users..."
            aria-label="Search users"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-12 bg-white/5 border border-white/10 rounded-xl pl-12 pr-4 text-[15px] font-medium focus:ring-2 focus:ring-blue-500/50 transition-all outline-none"
          />
        </div>
      }
    >
      <div className="border border-white/5 rounded-2xl bg-card/50 overflow-hidden backdrop-blur-sm shadow-2xl">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow className="border-white/5 hover:bg-transparent">
                <TableHead className="font-black uppercase text-[13px] tracking-widest py-6 px-6">User</TableHead>
                <TableHead className="font-black uppercase text-[13px] tracking-widest hidden sm:table-cell py-6 px-6">Telegram ID</TableHead>
                <TableHead className="font-black uppercase text-[13px] tracking-widest py-6 px-6">Balance</TableHead>
                <TableHead className="font-black uppercase text-[13px] tracking-widest hidden md:table-cell py-6 px-6">Tier</TableHead>
                <TableHead className="font-black uppercase text-[13px] tracking-widest hidden lg:table-cell py-6 px-6">Referrals</TableHead>
                <TableHead className="font-black uppercase text-[13px] tracking-widest hidden lg:table-cell py-6 px-6">Ref Invested</TableHead>
                <TableHead className="font-black uppercase text-[13px] tracking-widest py-6 px-6">Status</TableHead>
                <TableHead className="font-black uppercase text-[13px] tracking-widest text-right py-6 px-6">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isInitialLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i} className="border-white/5">
                    <TableCell className="py-6 px-6"><div className="h-10 w-40 bg-white/5 animate-pulse rounded-xl" /></TableCell>
                    <TableCell className="py-6 px-6 hidden sm:table-cell"><div className="h-6 w-32 bg-white/5 animate-pulse rounded-xl" /></TableCell>
                    <TableCell className="py-6 px-6"><div className="h-6 w-24 bg-white/5 animate-pulse rounded-xl" /></TableCell>
                    <TableCell className="py-6 px-6 hidden md:table-cell"><div className="h-6 w-20 bg-white/5 animate-pulse rounded-xl" /></TableCell>
                    <TableCell className="py-6 px-6 hidden lg:table-cell"><div className="h-6 w-16 bg-white/5 animate-pulse rounded-xl" /></TableCell>
                    <TableCell className="py-6 px-6 hidden lg:table-cell"><div className="h-6 w-24 bg-white/5 animate-pulse rounded-xl" /></TableCell>
                    <TableCell className="py-6 px-6"><div className="h-7 w-20 bg-white/5 animate-pulse rounded-xl" /></TableCell>
                    <TableCell className="py-6 px-6"><div className="h-10 w-24 bg-white/5 animate-pulse rounded-xl ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-20 text-[13px] font-bold text-muted-foreground uppercase tracking-widest">
                    No users found
                  </TableCell>
                </TableRow>
              ) : filteredUsers.map((user) => (
                <TableRow key={user.id} className="group border-white/5 hover:bg-white/[0.02] transition-colors">
                  <TableCell className="py-5 px-6">
                    <div className="flex flex-col gap-1">
                      <span className="font-bold whitespace-nowrap text-[15px] tracking-tight">
                        {user.first_name || user.last_name 
                          ? `${user.first_name || ''} ${user.last_name || ''}`.trim() 
                          : 'Anonymous'}
                      </span>
                      <span className="text-[12px] font-medium text-muted-foreground uppercase tracking-wider">@{user.username || 'N/A'}</span>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-[13px] text-muted-foreground hidden sm:table-cell py-5 px-6">{user.telegram_id}</TableCell>
                  <TableCell className="font-bold whitespace-nowrap text-[15px] py-5 px-6">
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-blue-500 font-black text-[12px] uppercase">{adminCurrency}</span>
                        <span className="text-[16px]">{getAmountInAdminCurrency(user.balance).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                      {adminCurrency !== user.currency && (
                        <span className="text-[11px] text-muted-foreground font-bold uppercase tracking-widest">
                          {user.currency} {getConvertedBalance(user).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell py-5 px-6">
                    <Badge variant="outline" className={`uppercase text-[12px] font-black px-3 py-1 h-7 rounded-lg border-white/10 ${
                      user.loyalty_tier === 'gold' ? 'text-yellow-500 border-yellow-500/20 bg-yellow-500/5' : 
                      user.loyalty_tier === 'silver' ? 'text-slate-400 border-slate-400/20 bg-slate-400/5' : 
                      'text-orange-700 border-orange-700/20 bg-orange-700/5'
                    }`}>
                      {user.loyalty_tier}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell py-5 px-6">
                    <span className="font-bold text-[15px]">{user.referral_count || 0}</span>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell py-5 px-6">
                    <div className="flex items-center gap-1.5">
                      <span className="text-blue-500 font-black text-[11px] uppercase">USD</span>
                      <span className="font-bold text-[15px]">{(user.total_referral_invested_usd || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                  </TableCell>
                  <TableCell className="py-5 px-6">
                    {user.is_blocked ? (
                      <Badge variant="destructive" className="uppercase text-[12px] font-black px-3 py-1 h-7 rounded-lg">Blocked</Badge>
                    ) : (
                      <Badge variant="default" className="uppercase text-[12px] font-black px-3 py-1 h-7 rounded-lg bg-green-500/10 text-green-500 border-green-500/20 hover:bg-green-500/20">Active</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right py-5 px-6">
                    <div className="flex justify-end gap-2 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity">
                      {canEdit && (
                        <>
                          <Button onClick={() => handleOpenEdit(user)} variant="ghost" size="icon" aria-label={`Edit ${user.username || 'user'}`} className="h-11 w-11 rounded-xl hover:bg-white/10">
                            <Edit className="h-5 w-5" />
                          </Button>
                          <Button 
                            onClick={() => handleToggleBlock(user)} 
                            variant="ghost" 
                            size="icon" 
                            disabled={loading}
                            aria-label={`${user.is_blocked ? 'Unblock' : 'Block'} ${user.username || 'user'}`}
                            className={`h-11 w-11 rounded-xl hover:bg-white/10 ${user.is_blocked ? 'text-green-500' : 'text-red-500'}`}
                          >
                            {user.is_blocked ? <CheckCircle className="h-5 w-5" /> : <Ban className="h-5 w-5" />}
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {isModalOpen && (
        <ClientPortal>
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200"
          onMouseDown={(e) => { if (e.target === e.currentTarget) closeEditModal(); }}
        >
          <div ref={modalRef} className="bg-background w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-[480px] sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden border-none sm:border border-white/10 animate-in slide-in-from-bottom-8 duration-300">
            <div className="flex justify-between items-center p-6 sm:p-8 border-b border-white/5 bg-muted/30 shrink-0">
              <div>
                <h2 className="text-xl font-black uppercase tracking-tight">Edit User</h2>
                <p className="text-[12px] font-bold text-muted-foreground uppercase tracking-widest mt-1">Manage user status and balance</p>
              </div>
              <button 
                onClick={closeEditModal} 
                aria-label="Close dialog"
                className="p-2 hover:bg-white/10 rounded-full transition-all active:scale-90"
              >
                <X size={24} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6 overflow-y-auto flex-1 min-h-0">
              {error && (
                <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3 animate-in fade-in zoom-in duration-200">
                  <div className="w-5 h-5 rounded-full border-2 border-red-500 mt-0.5 shrink-0" />
                  <p className="text-[13px] font-bold text-red-500 leading-tight">{error}</p>
                </div>
              )}
              <div className="space-y-2.5">
                <label htmlFor="user-balance" className="text-[12px] font-black uppercase tracking-widest text-muted-foreground ml-1">Balance ({currentUser?.currency})</label>
                <div className="flex gap-3">
                  <input
                    type="number"
                    step="0.01"
                    name="balance"
                    id="user-balance"
                    value={formData.balance ?? ''}
                    onChange={(e) => setFormData(prev => ({ 
                      ...prev, 
                      balance: e.target.value === '' ? 0 : parseFloat(e.target.value) 
                    }))}
                    className="flex-1 h-12 bg-white/5 border border-white/10 rounded-xl px-4 text-[15px] font-medium focus:ring-2 focus:ring-blue-500/50 transition-all outline-none"
                  />
                  <select
                    aria-label="Balance display currency"
                    value={formData.currency || currentUser?.currency || 'USD'}
                    onChange={(e) => {
                      const newCurrency = e.target.value;
                      const oldCurrency = formData.currency || currentUser?.currency || 'USD';
                      
                      // Unwind the display value back to canonical USD using the effective
                      // (spread-inclusive) rate, then re-apply for the new currency. This is
                      // the inverse of getConvertedBalance / handleSubmit, so no balance drift.
                      let balanceUSD = formData.balance || 0;
                      if (oldCurrency !== 'USD') {
                        balanceUSD = balanceUSD / getEffectiveRate(oldCurrency);
                      }

                      let newBalance = balanceUSD;
                      if (newCurrency !== 'USD') {
                        newBalance = balanceUSD * getEffectiveRate(newCurrency);
                      }

                      setFormData(prev => ({ 
                        ...prev, 
                        currency: newCurrency,
                        balance: parseFloat(newBalance.toFixed(2))
                      }));
                    }}
                    className="w-28 h-12 bg-white/5 border border-white/10 rounded-xl px-3 text-[13px] font-black uppercase tracking-widest focus:ring-2 focus:ring-blue-500/50 transition-all outline-none appearance-none cursor-pointer"
                  >
                    <option value="USD">USD</option>
                    {fxRates.map(rate => (
                      <option key={rate.target_currency} value={rate.target_currency}>{rate.target_currency}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Quick Adjustment */}
              <div className="space-y-2.5">
                <div className="flex justify-between items-center ml-1">
                  <label htmlFor="user-adjust" className="text-[12px] font-black uppercase tracking-widest text-muted-foreground">Quick Adjustment</label>
                  <span className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-tighter">Use negative to deduct</span>
                </div>
                <div className="flex gap-3">
                  <input
                    type="number"
                    step="0.01"
                    id="user-adjust"
                    placeholder="Amount (+/-)..."
                    value={adjustAmount}
                    onChange={(e) => setAdjustAmount(e.target.value)}
                    className="flex-1 h-12 bg-white/5 border border-white/10 rounded-xl px-4 text-[15px] font-medium focus:ring-2 focus:ring-blue-500/50 transition-all outline-none"
                  />
                  <select
                    aria-label="Adjustment currency"
                    value={adjustCurrency}
                    onChange={(e) => setAdjustCurrency(e.target.value)}
                    className="w-28 h-12 bg-white/5 border border-white/10 rounded-xl px-3 text-[13px] font-black uppercase tracking-widest focus:ring-2 focus:ring-blue-500/50 transition-all outline-none appearance-none cursor-pointer"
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
                    className="h-12 px-5 text-[12px] font-black uppercase rounded-xl border-white/10 hover:bg-white/5 active:scale-95"
                  >
                    Apply
                  </Button>
                </div>
              </div>

              <div className="space-y-2.5">
                <label htmlFor="user-loyalty-tier" className="text-[12px] font-black uppercase tracking-widest text-muted-foreground ml-1">Loyalty Tier</label>
                <select
                  name="loyalty_tier"
                  id="user-loyalty-tier"
                  value={formData.loyalty_tier || 'bronze'}
                  onChange={(e) => setFormData(prev => ({ ...prev, loyalty_tier: e.target.value }))}
                  className="w-full h-12 bg-white/5 border border-white/10 rounded-xl px-4 text-[15px] font-medium focus:ring-2 focus:ring-blue-500/50 transition-all outline-none appearance-none cursor-pointer"
                >
                  <option value="bronze">Bronze</option>
                  <option value="silver">Silver</option>
                  <option value="gold">Gold (Premium)</option>
                </select>
              </div>
              <div className="pt-4 flex gap-3">
                <Button 
                  type="button" 
                  variant="ghost" 
                  onClick={() => setIsModalOpen(false)} 
                  className="flex-1 h-12 rounded-xl font-black uppercase tracking-widest text-[13px] hover:bg-white/5"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={loading} 
                  className="flex-1 h-12 px-6 rounded-xl font-black uppercase tracking-widest text-[13px] shadow-xl shadow-blue-600/30 bg-blue-600 hover:bg-blue-700 transition-all"
                >
                  {loading ? 'Saving...' : 'Update'}
                </Button>
              </div>
            </form>
          </div>
        </div>
        </ClientPortal>
      )}
    </AdminPageShell>
  );
}
