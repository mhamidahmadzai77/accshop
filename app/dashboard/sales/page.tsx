// app/dashboard/sales/page.tsx

'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../contexts/AuthContext';
import type { Profile, Sale, SaleItem } from '../../../types';
import {
  Search,
  Eye,
  FileText,
  TrendingUp,
  PencilLine,
  Trash2,
  Save,
  Filter,
  ChevronDown,
  CalendarDays,
  CalendarRange,
  CalendarClock,
  Calendar,
  UserRound,
  Package,
  AlertCircle,
  X,
  UserCheck,
} from 'lucide-react';

interface SaleWithItems extends Sale {
  items?: SaleItem[];
  sale_items?: Array<{
    item_name?: string | null;
  }>;
  sold_by_profile?: {
    full_name?: string | null;
    username?: string | null;
  } | null;
}

type DateFilter = 'all' | 'today' | 'last_week' | 'last_month' | 'last_year';

type SaleEditForm = {
  customer_name: string;
  customer_phone: string;
  total_amount: number;
  total_profit: number;
  discount: number;
  final_amount: number;
  payment_method: Sale['payment_method'];
  status: Sale['status'];
};

type RequestData = {
  sale_number: string;
  customer_name: string | null;
  customer_phone: string | null;
  total_amount: number;
  total_profit: number;
  discount: number;
  final_amount: number;
  payment_method: Sale['payment_method'];
  status: Sale['status'];
  items?: SaleItem[];
};

const dateFilters: Array<{
  value: DateFilter;
  label: string;
  icon: ReactNode;
}> = [
  { value: 'all', label: 'All Time', icon: <CalendarRange className="h-4 w-4" /> },
  { value: 'today', label: "Today's Sales", icon: <CalendarClock className="h-4 w-4" /> },
  { value: 'last_week', label: 'Last Week', icon: <CalendarDays className="h-4 w-4" /> },
  { value: 'last_month', label: 'Last Month', icon: <Calendar className="h-4 w-4" /> },
  { value: 'last_year', label: 'Last Year', icon: <CalendarRange className="h-4 w-4" /> },
];

const formatAFN = (value: number) => `${Number(value || 0).toLocaleString()} ؋`;

const generateRangeStart = (filter: DateFilter) => {
  const now = new Date();

  switch (filter) {
    case 'today': {
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      return start;
    }
    case 'last_week':
      return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    case 'last_month':
      return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    case 'last_year':
      return new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
    case 'all':
    default:
      return null;
  }
};

const isWithinRange = (createdAt: string, filter: DateFilter) => {
  const start = generateRangeStart(filter);
  if (!start) return true;
  return new Date(createdAt).getTime() >= start.getTime();
};

export default function Sales() {
  const { profile } = useAuth();

  const [sales, setSales] = useState<SaleWithItems[]>([]);
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [usersLoading, setUsersLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');

  const [selectedSale, setSelectedSale] = useState<SaleWithItems | null>(null);
  const [showModal, setShowModal] = useState(false);

  const [showAdminEditModal, setShowAdminEditModal] = useState(false);
  const [adminEditingSale, setAdminEditingSale] = useState<SaleWithItems | null>(null);
  const [adminEditForm, setAdminEditForm] = useState<SaleEditForm>({
    customer_name: '',
    customer_phone: '',
    total_amount: 0,
    total_profit: 0,
    discount: 0,
    final_amount: 0,
    payment_method: 'cash',
    status: 'completed',
  });
  const [adminSaving, setAdminSaving] = useState(false);

  const [showRequestEditModal, setShowRequestEditModal] = useState(false);
  const [requestEditingSale, setRequestEditingSale] = useState<SaleWithItems | null>(null);
  const [requestEditForm, setRequestEditForm] = useState<SaleEditForm>({
    customer_name: '',
    customer_phone: '',
    total_amount: 0,
    total_profit: 0,
    discount: 0,
    final_amount: 0,
    payment_method: 'cash',
    status: 'completed',
  });
  const [editReason, setEditReason] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingSale, setDeletingSale] = useState<SaleWithItems | null>(null);
  const [deletingSaleLoading, setDeletingSaleLoading] = useState(false);

  const [message, setMessage] = useState<{ type: 'success' | 'error' | ''; text: string }>({
    type: '',
    text: '',
  });

  const isAdmin = profile?.role === 'admin';

  useEffect(() => {
    void fetchSales();
  }, [profile?.id, isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      void fetchUsers();
    }
  }, [isAdmin]);

  const fetchUsers = async () => {
    try {
      setUsersLoading(true);

      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, full_name, role, is_active, email, created_at, updated_at')
        .order('full_name', { ascending: true });

      if (error) throw error;
      setUsers((data as Profile[]) || []);
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setUsersLoading(false);
    }
  };

  const fetchSales = async () => {
    try {
      setLoading(true);

      let query = supabase
        .from('sales')
        .select('*, sold_by_profile:profiles!sales_sold_by_fkey(full_name, username), sale_items(item_name)')
        .order('created_at', { ascending: false });

      if (!isAdmin && profile?.id) {
        query = query.eq('sold_by', profile.id);
      }

      const { data, error } = await query;

      if (error) throw error;
      setSales((data as SaleWithItems[]) || []);
    } catch (error) {
      console.error('Error fetching sales:', error);
      setMessage({
        type: 'error',
        text: 'Failed to load sales.',
      });
    } finally {
      setLoading(false);
    }
  };

  const canDeleteSale = (sale: SaleWithItems) => {
    return Boolean(profile?.id && sale.sold_by && profile.id === sale.sold_by);
  };

  const canShopkeeperRequestEdit = (sale: SaleWithItems) => {
    return Boolean(profile?.id && sale.sold_by && profile.id === sale.sold_by && !isAdmin);
  };

  const canAdminEditOwnSale = (sale: SaleWithItems) => {
    return Boolean(isAdmin && profile?.id && sale.sold_by && profile.id === sale.sold_by);
  };

  const loadSaleItems = async (saleId: string) => {
    const { data, error } = await supabase.from('sale_items').select('*').eq('sale_id', saleId);
    if (error) throw error;
    return (data as SaleItem[]) || [];
  };

  const viewSaleDetails = async (sale: SaleWithItems) => {
    try {
      const items = await loadSaleItems(sale.id);
      setSelectedSale({ ...sale, items });
      setShowModal(true);
    } catch (error) {
      console.error('Error fetching sale items:', error);
      setMessage({
        type: 'error',
        text: 'Failed to load sale details.',
      });
    }
  };

  const openAdminEditModal = async (sale: SaleWithItems) => {
    try {
      const items = sale.items?.length ? sale.items : await loadSaleItems(sale.id);
      setAdminEditingSale({ ...sale, items });
      setAdminEditForm({
        customer_name: sale.customer_name || '',
        customer_phone: sale.customer_phone || '',
        total_amount: Number(sale.total_amount || 0),
        total_profit: Number(sale.total_profit || 0),
        discount: Number(sale.discount || 0),
        final_amount: Number(sale.final_amount || 0),
        payment_method: sale.payment_method || 'cash',
        status: sale.status || 'completed',
      });
      setShowAdminEditModal(true);
    } catch (error) {
      console.error('Error opening admin edit modal:', error);
      setMessage({
        type: 'error',
        text: 'Failed to open edit form.',
      });
    }
  };

  const openRequestEditModal = async (sale: SaleWithItems) => {
    try {
      const items = sale.items?.length ? sale.items : await loadSaleItems(sale.id);
      setRequestEditingSale({ ...sale, items });
      setRequestEditForm({
        customer_name: sale.customer_name || '',
        customer_phone: sale.customer_phone || '',
        total_amount: Number(sale.total_amount || 0),
        total_profit: Number(sale.total_profit || 0),
        discount: Number(sale.discount || 0),
        final_amount: Number(sale.final_amount || 0),
        payment_method: sale.payment_method || 'cash',
        status: sale.status || 'completed',
      });
      setEditReason('');
      setShowRequestEditModal(true);
    } catch (error) {
      console.error('Error opening request edit modal:', error);
      setMessage({
        type: 'error',
        text: 'Failed to open request form.',
      });
    }
  };

  const buildRequestData = (sale: SaleWithItems, form: SaleEditForm): RequestData => ({
    sale_number: sale.sale_number,
    customer_name: form.customer_name.trim() || null,
    customer_phone: form.customer_phone.trim() || null,
    total_amount: Number(form.total_amount || 0),
    total_profit: Number(form.total_profit || 0),
    discount: Number(form.discount || 0),
    final_amount: Number(form.final_amount || 0),
    payment_method: form.payment_method,
    status: form.status,
    items: sale.items || [],
  });

  const saveAdminSaleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminEditingSale) return;

    setAdminSaving(true);
    setMessage({ type: '', text: '' });

    try {
      const payload = {
        customer_name: adminEditForm.customer_name.trim() || null,
        customer_phone: adminEditForm.customer_phone.trim() || null,
        total_amount: Number(adminEditForm.total_amount || 0),
        total_profit: Number(adminEditForm.total_profit || 0),
        discount: Number(adminEditForm.discount || 0),
        final_amount: Number(adminEditForm.final_amount || 0),
        payment_method: adminEditForm.payment_method,
        status: adminEditForm.status,
      };

      const { error } = await supabase.from('sales').update(payload).eq('id', adminEditingSale.id);

      if (error) throw error;

      setShowAdminEditModal(false);
      setAdminEditingSale(null);
      setMessage({
        type: 'success',
        text: 'Sale updated successfully.',
      });
      await fetchSales();
    } catch (error) {
      console.error('Error updating sale:', error);
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Failed to update sale.',
      });
    } finally {
      setAdminSaving(false);
    }
  };

  const submitEditRequest = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!requestEditingSale) return;

    if (!editReason.trim()) {
      setMessage({
        type: 'error',
        text: 'Please add a reason for this change request.',
      });
      return;
    }

    setSubmittingRequest(true);
    setMessage({ type: '', text: '' });

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user?.id) {
        throw new Error('You must be signed in.');
      }

      const requestData = buildRequestData(requestEditingSale, requestEditForm);

      const { error } = await supabase.from('sale_change_requests').insert({
        sale_id: requestEditingSale.id,
        requested_by: user.id,
        request_type: 'update',
        request_data: requestData,
        reason: editReason.trim(),
        status: 'pending',
      });

      if (error) throw error;

      setShowRequestEditModal(false);
      setRequestEditingSale(null);
      setEditReason('');
      setMessage({
        type: 'success',
        text: 'Your change request was sent to the admin for review.',
      });
      await fetchSales();
    } catch (error) {
      console.error('Error creating change request:', error);
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Failed to create change request.',
      });
    } finally {
      setSubmittingRequest(false);
    }
  };

  const openDeleteModal = (sale: SaleWithItems) => {
    setDeletingSale(sale);
    setShowDeleteModal(true);
  };

  const confirmDeleteSale = async () => {
    if (!deletingSale) return;

    setDeletingSaleLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const saleId = deletingSale.id;

      const { data: saleItems, error: saleItemsError } = await supabase
        .from('sale_items')
        .select('item_id, quantity')
        .eq('sale_id', saleId);

      if (saleItemsError) throw saleItemsError;

      for (const row of saleItems || []) {
        if (!row.item_id) continue;

        const { data: itemRow, error: itemError } = await supabase
          .from('items')
          .select('stock_quantity')
          .eq('id', row.item_id)
          .single();

        if (itemError) throw itemError;

        const currentStock = Number(itemRow?.stock_quantity || 0);
        const nextStock = currentStock + Number(row.quantity || 0);

        const { error: stockError } = await supabase
          .from('items')
          .update({ stock_quantity: nextStock })
          .eq('id', row.item_id);

        if (stockError) throw stockError;
      }

      const { error: requestDeleteError } = await supabase
        .from('sale_change_requests')
        .delete()
        .eq('sale_id', saleId);

      if (requestDeleteError) throw requestDeleteError;

      const { error: saleItemsDeleteError } = await supabase
        .from('sale_items')
        .delete()
        .eq('sale_id', saleId);

      if (saleItemsDeleteError) throw saleItemsDeleteError;

      const { error: saleDeleteError } = await supabase.from('sales').delete().eq('id', saleId);

      if (saleDeleteError) throw saleDeleteError;

      setShowDeleteModal(false);
      setDeletingSale(null);
      setMessage({
        type: 'success',
        text: `Sale ${deletingSale.sale_number} deleted successfully.`,
      });

      await fetchSales();
    } catch (error) {
      console.error('Error deleting sale:', error);
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Failed to delete sale.',
      });
    } finally {
      setDeletingSaleLoading(false);
    }
  };

  const filteredSales = useMemo(() => {
    const search = searchTerm.toLowerCase();

    return sales.filter((sale) => {
      const saleNumber = sale.sale_number?.toLowerCase() || '';
      const customerName = sale.customer_name?.toLowerCase() || '';
      const soldByName =
        sale.sold_by_profile?.username?.toLowerCase() ||
        sale.sold_by_profile?.full_name?.toLowerCase() ||
        '';

      const matchesSearch =
        saleNumber.includes(search) ||
        customerName.includes(search) ||
        soldByName.includes(search);

      const matchesUser = isAdmin ? selectedUserId === 'all' || sale.sold_by === selectedUserId : true;
      const matchesDate = isWithinRange(sale.created_at, dateFilter);

      return matchesSearch && matchesUser && matchesDate;
    });
  }, [sales, searchTerm, selectedUserId, dateFilter, isAdmin]);

  const totalRevenue = filteredSales.reduce((sum, sale) => sum + Number(sale.final_amount || 0), 0);
  const totalProfit = filteredSales.reduce((sum, sale) => sum + Number(sale.total_profit || 0), 0);

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 p-6 shadow-xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-white/90 backdrop-blur">
              Sales
            </div>
            <h1 className="text-3xl font-bold text-white sm:text-4xl">
              {isAdmin ? 'All Sales' : 'My Sales'}
            </h1>
            <p className="max-w-2xl text-sm text-white/80 sm:text-base">
              {isAdmin
                ? 'View all users sales, filter by seller, and narrow results by date.'
                : 'View only your own sales, filter by date, and manage your records.'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-2xl bg-white/15 px-5 py-4 text-white">
            <div className="rounded-2xl bg-white/10 px-4 py-3 text-center backdrop-blur">
              <p className="text-xs uppercase tracking-wider text-white/70">Filtered</p>
              <p className="mt-1 text-3xl font-bold">{filteredSales.length}</p>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-3 text-center backdrop-blur">
              <p className="text-xs uppercase tracking-wider text-white/70">Revenue</p>
              <p className="mt-1 text-3xl font-bold">{formatAFN(totalRevenue)}</p>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-3 text-center backdrop-blur">
              <p className="text-xs uppercase tracking-wider text-white/70">Profit</p>
              <p className="mt-1 text-3xl font-bold">{formatAFN(totalProfit)}</p>
            </div>
          </div>
        </div>
      </div>

      {message.text && (
        <div
          className={`rounded-2xl border p-4 shadow-sm ${
            message.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_auto_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search sales by number, customer, or seller..."
            className="w-full rounded-2xl border border-gray-200 bg-white py-3 pl-11 pr-4 shadow-sm outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          />
        </div>

        {isAdmin && (
          <div className="relative min-w-[240px]">
            <UserRound className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="w-full appearance-none rounded-2xl border border-gray-200 bg-white py-3 pl-11 pr-10 shadow-sm outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              disabled={usersLoading}
            >
              <option value="all">All Users</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.full_name || user.username || user.id}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          </div>
        )}

        <div className="relative min-w-[220px]">
          <Filter className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as DateFilter)}
            className="w-full appearance-none rounded-2xl border border-gray-200 bg-white py-3 pl-11 pr-10 shadow-sm outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          >
            {dateFilters.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        </div>
      </div>

      {loading ? (
        <div className="flex h-64 items-center justify-center rounded-3xl border border-gray-100 bg-white shadow-sm">
          <div className="flex flex-col items-center gap-3">
            <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-indigo-600" />
            <p className="text-sm font-medium text-gray-500">Loading sales...</p>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Sale Number
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Customer
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Total
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Profit
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Payment
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Status
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Sold By
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Date
                  </th>
                  <th className="px-6 py-4 text-right text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {filteredSales.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-6 py-10 text-center text-gray-500">
                      No sales found
                    </td>
                  </tr>
                ) : (
                  filteredSales.map((sale) => {
                    const itemNames =
                      sale.sale_items?.map((item) => item.item_name).filter(Boolean) || [];
                    const firstItemName = itemNames[0] || 'N/A';
                    const moreCount = itemNames.length > 1 ? itemNames.length - 1 : 0;

                    return (
                      <tr key={sale.id} className="transition hover:bg-gray-50/80">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="space-y-1">
                            <span className="font-semibold text-indigo-600">{sale.sale_number}</span>
                            <p className="text-xs text-gray-500">
                              {firstItemName}
                              {moreCount > 0 ? ` +${moreCount} more` : ''}
                            </p>
                          </div>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="text-gray-900">{sale.customer_name || 'N/A'}</span>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="font-semibold text-gray-900">
                            {formatAFN(Number(sale.final_amount || 0))}
                          </span>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="font-semibold text-green-600">
                            {formatAFN(Number(sale.total_profit || 0))}
                          </span>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold capitalize text-gray-700">
                            {sale.payment_method}
                          </span>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                              sale.status === 'completed'
                                ? 'bg-green-100 text-green-700'
                                : sale.status === 'pending'
                                ? 'bg-yellow-100 text-yellow-700'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {sale.status}
                          </span>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {sale.sold_by_profile?.username || sale.sold_by_profile?.full_name || 'N/A'}
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {new Date(sale.created_at).toLocaleDateString()}
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <div className="flex items-center justify-end gap-2">
                            {canAdminEditOwnSale(sale) ? (
                              <button
                                onClick={() => void openAdminEditModal(sale)}
                                className="inline-flex items-center gap-2 rounded-xl px-4 py-2 font-medium text-amber-700 transition hover:bg-amber-50"
                                type="button"
                              >
                                <PencilLine className="h-4 w-4" />
                                Edit
                              </button>
                            ) : canShopkeeperRequestEdit(sale) ? (
                              <button
                                onClick={() => void openRequestEditModal(sale)}
                                className="inline-flex items-center gap-2 rounded-xl px-4 py-2 font-medium text-amber-700 transition hover:bg-amber-50"
                                type="button"
                              >
                                <PencilLine className="h-4 w-4" />
                                Edit
                              </button>
                            ) : null}

                            {canDeleteSale(sale) && (
                              <button
                                onClick={() => openDeleteModal(sale)}
                                className="inline-flex items-center gap-2 rounded-xl px-4 py-2 font-medium text-red-700 transition hover:bg-red-50"
                                type="button"
                              >
                                <Trash2 className="h-4 w-4" />
                                Delete
                              </button>
                            )}

                            <button
                              onClick={() => void viewSaleDetails(sale)}
                              className="inline-flex items-center gap-2 rounded-xl px-4 py-2 font-medium text-indigo-600 transition hover:bg-indigo-50"
                              type="button"
                            >
                              <Eye className="h-4 w-4" />
                              View
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && selectedSale && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center px-4 py-8">
            <div
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
              onClick={() => setShowModal(false)}
            />

            <div className="relative w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-2xl">
              <div className="border-b border-gray-100 bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-5 text-white">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm uppercase tracking-[0.2em] text-indigo-100">
                      Sale Details
                    </p>
                    <h3 className="mt-1 text-2xl font-bold">{selectedSale.sale_number}</h3>
                  </div>

                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                      selectedSale.status === 'completed'
                        ? 'bg-green-400/20 text-green-100'
                        : selectedSale.status === 'pending'
                        ? 'bg-yellow-400/20 text-yellow-100'
                        : 'bg-red-400/20 text-red-100'
                    }`}
                  >
                    {selectedSale.status}
                  </span>
                </div>
              </div>

              <div className="max-h-[80vh] overflow-y-auto p-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Customer
                    </p>
                    <p className="mt-1 text-base font-semibold text-gray-900">
                      {selectedSale.customer_name || 'N/A'}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Sold By
                    </p>
                    <p className="mt-1 text-base font-semibold text-gray-900">
                      {selectedSale.sold_by_profile?.username ||
                        selectedSale.sold_by_profile?.full_name ||
                        'N/A'}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Payment Method
                    </p>
                    <p className="mt-1 text-base font-semibold text-gray-900 capitalize">
                      {selectedSale.payment_method}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Submitted
                    </p>
                    <p className="mt-1 text-base font-semibold text-gray-900">
                      {new Date(selectedSale.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-gray-100 bg-white p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Summary
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <div className="rounded-2xl bg-gray-50 p-4">
                      <p className="text-xs uppercase tracking-wider text-gray-500">Total Amount</p>
                      <p className="mt-1 font-bold text-gray-900">
                        {formatAFN(Number(selectedSale.total_amount || 0))}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-gray-50 p-4">
                      <p className="text-xs uppercase tracking-wider text-gray-500">Discount</p>
                      <p className="mt-1 font-bold text-red-600">
                        -{formatAFN(Number(selectedSale.discount || 0))}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-gray-50 p-4">
                      <p className="text-xs uppercase tracking-wider text-gray-500">Final Amount</p>
                      <p className="mt-1 font-bold text-indigo-700">
                        {formatAFN(Number(selectedSale.final_amount || 0))}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-gray-50 p-4">
                      <p className="text-xs uppercase tracking-wider text-gray-500">Profit</p>
                      <p className="mt-1 font-bold text-emerald-600">
                        {formatAFN(Number(selectedSale.total_profit || 0))}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-gray-100 bg-gray-50 p-4">
                  <div className="mb-3 flex items-center gap-2">
                    <Package className="h-5 w-5 text-indigo-600" />
                    <p className="text-sm font-semibold text-gray-900">Items</p>
                  </div>

                  <div className="space-y-3">
                    {selectedSale.items?.length ? (
                      selectedSale.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between rounded-2xl border border-gray-200 bg-white p-4"
                        >
                          <div>
                            <p className="font-semibold text-gray-900">{item.item_name}</p>
                            <p className="text-sm text-gray-500">{item.item_code}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-gray-900">
                              {item.quantity} × {formatAFN(Number(item.unit_price))}
                            </p>
                            <p className="text-sm text-emerald-600">
                              Profit: {formatAFN(Number(item.profit))}
                            </p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-gray-500">No items available.</p>
                    )}
                  </div>
                </div>

                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  {canAdminEditOwnSale(selectedSale) ? (
                    <button
                      onClick={() => {
                        setShowModal(false);
                        void openAdminEditModal(selectedSale);
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-amber-600 px-6 py-3 font-semibold text-white shadow-lg transition hover:bg-amber-700"
                      type="button"
                    >
                      <PencilLine className="h-4 w-4" />
                      Edit Sale
                    </button>
                  ) : canShopkeeperRequestEdit(selectedSale) ? (
                    <button
                      onClick={() => {
                        setShowModal(false);
                        void openRequestEditModal(selectedSale);
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-amber-600 px-6 py-3 font-semibold text-white shadow-lg transition hover:bg-amber-700"
                      type="button"
                    >
                      <PencilLine className="h-4 w-4" />
                      Request Edit
                    </button>
                  ) : null}

                  {canDeleteSale(selectedSale) && (
                    <button
                      onClick={() => {
                        setShowModal(false);
                        openDeleteModal(selectedSale);
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-red-600 px-6 py-3 font-semibold text-white shadow-lg transition hover:bg-red-700"
                      type="button"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete Sale
                    </button>
                  )}

                  <button
                    onClick={() => setShowModal(false)}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border border-gray-300 px-6 py-3 font-semibold text-gray-700 transition hover:bg-gray-50"
                    type="button"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showAdminEditModal && adminEditingSale && (
        <div className="fixed inset-0 z-[60] overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center px-4 py-8">
            <div
              className="fixed inset-0 bg-gray-950/60 backdrop-blur-sm"
              onClick={() => setShowAdminEditModal(false)}
            />

            <div className="relative w-full max-w-5xl overflow-hidden rounded-3xl bg-white shadow-2xl">
              <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-5 text-white">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15">
                    <UserCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold">Edit Sale</h3>
                    <p className="mt-1 text-sm text-indigo-100">Changes will be saved immediately.</p>
                  </div>
                </div>
              </div>

              <form onSubmit={saveAdminSaleEdit} className="space-y-5 p-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Sale Number</label>
                    <input
                      type="text"
                      value={adminEditingSale.sale_number}
                      readOnly
                      className="w-full rounded-2xl border border-gray-300 bg-gray-100 px-4 py-3 text-gray-600 outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Customer Name</label>
                    <input
                      type="text"
                      value={adminEditForm.customer_name}
                      onChange={(e) =>
                        setAdminEditForm((prev) => ({ ...prev, customer_name: e.target.value }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Customer Phone</label>
                    <input
                      type="text"
                      value={adminEditForm.customer_phone}
                      onChange={(e) =>
                        setAdminEditForm((prev) => ({ ...prev, customer_phone: e.target.value }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Payment Method</label>
                    <select
                      value={adminEditForm.payment_method}
                      onChange={(e) =>
                        setAdminEditForm((prev) => ({
                          ...prev,
                          payment_method: e.target.value as Sale['payment_method'],
                        }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    >
                      <option value="cash">Cash</option>
                      <option value="card">Card</option>
                      <option value="online">Online</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Status</label>
                    <select
                      value={adminEditForm.status}
                      onChange={(e) =>
                        setAdminEditForm((prev) => ({
                          ...prev,
                          status: e.target.value as Sale['status'],
                        }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    >
                      <option value="completed">Completed</option>
                      <option value="pending">Pending</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Total Amount</label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={adminEditForm.total_amount}
                      onChange={(e) =>
                        setAdminEditForm((prev) => ({
                          ...prev,
                          total_amount: Number(e.target.value || 0),
                        }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Total Profit</label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={adminEditForm.total_profit}
                      onChange={(e) =>
                        setAdminEditForm((prev) => ({
                          ...prev,
                          total_profit: Number(e.target.value || 0),
                        }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Discount</label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={adminEditForm.discount}
                      onChange={(e) =>
                        setAdminEditForm((prev) => ({
                          ...prev,
                          discount: Number(e.target.value || 0),
                        }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Final Amount</label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={adminEditForm.final_amount}
                      onChange={(e) =>
                        setAdminEditForm((prev) => ({
                          ...prev,
                          final_amount: Number(e.target.value || 0),
                        }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    />
                  </div>
                </div>

                <div className="rounded-3xl border border-gray-100 bg-gray-50 p-5">
                  <div className="mb-4 flex items-center gap-2">
                    <Package className="h-5 w-5 text-indigo-600" />
                    <h4 className="text-lg font-semibold text-gray-900">Sale Items</h4>
                  </div>

                  <div className="space-y-3">
                    {adminEditingSale.items?.length ? (
                      adminEditingSale.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between rounded-2xl border border-gray-200 bg-white p-4"
                        >
                          <div>
                            <p className="font-semibold text-gray-900">{item.item_name}</p>
                            <p className="text-sm text-gray-500">{item.item_code}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-gray-900">
                              {item.quantity} × {formatAFN(Number(item.unit_price))}
                            </p>
                            <p className="text-sm text-emerald-600">
                              Profit: {formatAFN(Number(item.profit))}
                            </p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-gray-500">No items loaded.</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAdminEditModal(false)}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border border-gray-300 px-6 py-3 font-semibold text-gray-700 transition hover:bg-gray-50"
                  >
                    <X className="h-4 w-4" />
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={adminSaving}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-3 font-semibold text-white shadow-lg transition hover:from-indigo-700 hover:to-purple-700 disabled:opacity-70"
                  >
                    <Save className="h-4 w-4" />
                    {adminSaving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {showRequestEditModal && requestEditingSale && (
        <div className="fixed inset-0 z-[60] overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center px-4 py-8">
            <div
              className="fixed inset-0 bg-gray-950/60 backdrop-blur-sm"
              onClick={() => setShowRequestEditModal(false)}
            />

            <div className="relative w-full max-w-5xl overflow-hidden rounded-3xl bg-white shadow-2xl">
              <div className="bg-gradient-to-r from-amber-600 to-orange-600 px-6 py-5 text-white">
                <h3 className="text-2xl font-bold">Request Sale Edit</h3>
                <p className="mt-1 text-sm text-amber-100">
                  Sale #{requestEditingSale.sale_number} will be sent to admin for review.
                </p>
              </div>

              <form onSubmit={submitEditRequest} className="space-y-5 p-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Customer Name</label>
                    <input
                      type="text"
                      value={requestEditForm.customer_name}
                      onChange={(e) =>
                        setRequestEditForm((prev) => ({ ...prev, customer_name: e.target.value }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Customer Phone</label>
                    <input
                      type="text"
                      value={requestEditForm.customer_phone}
                      onChange={(e) =>
                        setRequestEditForm((prev) => ({ ...prev, customer_phone: e.target.value }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Payment Method</label>
                    <select
                      value={requestEditForm.payment_method}
                      onChange={(e) =>
                        setRequestEditForm((prev) => ({
                          ...prev,
                          payment_method: e.target.value as Sale['payment_method'],
                        }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                    >
                      <option value="cash">Cash</option>
                      <option value="card">Card</option>
                      <option value="online">Online</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Status</label>
                    <select
                      value={requestEditForm.status}
                      onChange={(e) =>
                        setRequestEditForm((prev) => ({
                          ...prev,
                          status: e.target.value as Sale['status'],
                        }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                    >
                      <option value="completed">Completed</option>
                      <option value="pending">Pending</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Total Amount</label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={requestEditForm.total_amount}
                      onChange={(e) =>
                        setRequestEditForm((prev) => ({
                          ...prev,
                          total_amount: Number(e.target.value || 0),
                        }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Total Profit</label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={requestEditForm.total_profit}
                      onChange={(e) =>
                        setRequestEditForm((prev) => ({
                          ...prev,
                          total_profit: Number(e.target.value || 0),
                        }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Discount</label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={requestEditForm.discount}
                      onChange={(e) =>
                        setRequestEditForm((prev) => ({
                          ...prev,
                          discount: Number(e.target.value || 0),
                        }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Final Amount</label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={requestEditForm.final_amount}
                      onChange={(e) =>
                        setRequestEditForm((prev) => ({
                          ...prev,
                          final_amount: Number(e.target.value || 0),
                        }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                    />
                  </div>
                </div>

                <div className="rounded-3xl border border-gray-100 bg-gray-50 p-5">
                  <div className="mb-4 flex items-center gap-2">
                    <Package className="h-5 w-5 text-indigo-600" />
                    <h4 className="text-lg font-semibold text-gray-900">Sale Items</h4>
                  </div>

                  <div className="space-y-3">
                    {requestEditingSale.items?.length ? (
                      requestEditingSale.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between rounded-2xl border border-gray-200 bg-white p-4"
                        >
                          <div>
                            <p className="font-semibold text-gray-900">{item.item_name}</p>
                            <p className="text-sm text-gray-500">{item.item_code}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-gray-900">
                              {item.quantity} × {formatAFN(Number(item.unit_price))}
                            </p>
                            <p className="text-sm text-emerald-600">
                              Profit: {formatAFN(Number(item.profit))}
                            </p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-gray-500">No items loaded.</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Reason for Change
                  </label>
                  <textarea
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    rows={4}
                    placeholder="Explain why this sale needs to be changed..."
                    className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowRequestEditModal(false)}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border border-gray-300 px-6 py-3 font-semibold text-gray-700 transition hover:bg-gray-50"
                  >
                    <X className="h-4 w-4" />
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={submittingRequest}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-600 to-orange-600 px-6 py-3 font-semibold text-white shadow-lg transition hover:from-amber-700 hover:to-orange-700 disabled:opacity-70"
                  >
                    <Save className="h-4 w-4" />
                    {submittingRequest ? 'Sending...' : 'Send Request'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {showDeleteModal && deletingSale && (
        <div className="fixed inset-0 z-[70] overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center px-4 py-8">
            <div
              className="fixed inset-0 bg-gray-950/70 backdrop-blur-sm"
              onClick={() => setShowDeleteModal(false)}
            />

            <div className="relative w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl">
              <div className="bg-gradient-to-r from-red-600 to-rose-600 px-6 py-5 text-white">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15">
                    <AlertCircle className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold">Delete Sale</h3>
                    <p className="mt-1 text-sm text-red-100">
                      This action will permanently remove the sale and restore stock.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-4 p-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Sale Number
                    </p>
                    <p className="mt-1 font-semibold text-gray-900">{deletingSale.sale_number}</p>
                  </div>
                  
                  <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Customer
                    </p>
                    <p className="mt-1 font-semibold text-gray-900">
                      {deletingSale.customer_name || 'N/A'}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Final Amount
                    </p>
                    <p className="mt-1 font-semibold text-gray-900">
                      {formatAFN(Number(deletingSale.final_amount || 0))}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Sold By
                    </p>
                    <p className="mt-1 font-semibold text-gray-900">
                      {deletingSale.sold_by_profile?.username ||
                        deletingSale.sold_by_profile?.full_name ||
                        'N/A'}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-red-100 bg-red-50 p-4">
                  <p className="text-sm leading-6 text-red-800">
                    Deleting this sale will remove its items, restore stock quantities, and delete related
                    change requests linked to this sale.
                  </p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => setShowDeleteModal(false)}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border border-gray-300 px-6 py-3 font-semibold text-gray-700 transition hover:bg-gray-50"
                  >
                    <X className="h-4 w-4" />
                    Cancel
                  </button>

                  <button
                    type="button"
                    onClick={() => void confirmDeleteSale()}
                    disabled={deletingSaleLoading}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 px-6 py-3 font-semibold text-white shadow-lg transition hover:from-red-700 hover:to-rose-700 disabled:opacity-70"
                  >
                    <Trash2 className="h-4 w-4" />
                    {deletingSaleLoading ? 'Deleting...' : 'Delete Sale'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
