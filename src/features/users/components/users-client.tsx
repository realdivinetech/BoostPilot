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

interface UsersClientProps {
  initialUsers: User[];
}

export default function UsersClient({ initialUsers }: UsersClientProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [formData, setFormData] = useState<Partial<User>>({});
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredUsers = initialUsers.filter(u => 
    (u.username?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
    (u.first_name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
    (u.last_name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
    u.telegram_id.toString().includes(searchQuery)
  );

  const handleOpenEdit = (user: User) => {
    setCurrentUser(user);
    setFormData({
      balance: user.balance,
      loyalty_tier: user.loyalty_tier
    });
    setIsModalOpen(true);
  };

  const handleToggleBlock = async (user: User) => {
    if (confirm(`Are you sure you want to ${user.is_blocked ? 'unblock' : 'block'} this user?`)) {
      try {
        setLoading(true);
        await toggleBlockUser(user.id, !user.is_blocked);
      } catch (e: any) {
        alert(e.message || 'Failed to update user');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setLoading(true);
    try {
      await updateUser(currentUser.id, formData);
      setIsModalOpen(false);
    } catch (e: any) {
      alert(e.message || 'Failed to save user');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminPageShell 
      title="Users" 
      actions={
        <div className="relative w-full md:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            placeholder="Search users..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-muted/50 border-none rounded-xl pl-10 pr-4 py-2 text-sm focus:ring-2 focus:ring-blue-500 transition-all outline-none"
          />
        </div>
      }
    >
      <div className="border rounded-xl bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="font-black uppercase text-[10px] tracking-widest">User</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest hidden sm:table-cell">Telegram ID</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest">Balance</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest hidden md:table-cell">Tier</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest">Status</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.map((user) => (
                <TableRow key={user.id} className="group">
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-bold whitespace-nowrap">
                        {user.first_name || user.last_name 
                          ? `${user.first_name || ''} ${user.last_name || ''}`.trim() 
                          : 'Anonymous'}
                      </span>
                      <span className="text-xs text-muted-foreground">@{user.username || 'N/A'}</span>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground hidden sm:table-cell">{user.telegram_id}</TableCell>
                  <TableCell className="font-bold whitespace-nowrap">{user.currency} {user.balance.toFixed(2)}</TableCell>
                  <TableCell className="hidden md:table-cell"><Badge variant="outline" className="uppercase text-[9px] font-black">{user.loyalty_tier}</Badge></TableCell>
                  <TableCell>
                    {user.is_blocked ? (
                      <Badge variant="destructive" className="uppercase text-[9px] font-black">Blocked</Badge>
                    ) : (
                      <Badge variant="default" className="uppercase text-[9px] font-black bg-green-500 hover:bg-green-600">Active</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                      <Button onClick={() => handleOpenEdit(user)} variant="ghost" size="icon" className="h-8 w-8">
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button 
                        onClick={() => handleToggleBlock(user)} 
                        variant="ghost" 
                        size="icon" 
                        className={`h-8 w-8 ${user.is_blocked ? 'text-green-500 hover:text-green-600' : 'text-red-500 hover:text-red-600'}`}
                      >
                        {user.is_blocked ? <CheckCircle className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="bg-background rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border">
            <div className="flex justify-between items-center p-6 border-b">
              <h2 className="text-xl font-black uppercase tracking-tight">Edit User</h2>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-accent rounded-full transition-colors">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Balance ({currentUser?.currency})</label>
                <input
                  type="number"
                  step="0.01"
                  name="balance"
                  value={formData.balance || 0}
                  onChange={(e) => setFormData(prev => ({ ...prev, balance: parseFloat(e.target.value) }))}
                  className="w-full h-11 bg-muted/50 border-none rounded-xl px-4 text-sm focus:ring-2 focus:ring-blue-500 transition-all outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Loyalty Tier</label>
                <select
                  name="loyalty_tier"
                  value={formData.loyalty_tier || 'bronze'}
                  onChange={(e) => setFormData(prev => ({ ...prev, loyalty_tier: e.target.value }))}
                  className="w-full h-11 bg-muted/50 border-none rounded-xl px-4 text-sm focus:ring-2 focus:ring-blue-500 transition-all outline-none"
                >
                  <option value="bronze">Bronze</option>
                  <option value="silver">Silver</option>
                  <option value="gold">Gold</option>
                  <option value="platinum">Platinum</option>
                </select>
              </div>
              <div className="pt-2">
                <Button type="submit" className="w-full h-12 rounded-xl font-black uppercase tracking-widest" disabled={loading}>
                  {loading ? 'Saving...' : 'Update User'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminPageShell>
  );
}
