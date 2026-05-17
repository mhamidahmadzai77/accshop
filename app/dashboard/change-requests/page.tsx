// app/dashboard/change-requests/page.tsx

'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../contexts/AuthContext';
import type { Sale, SaleChangeRequest } from '../../../types';
import {
  Search,
  Check,
  X,
  Eye,
  Clock,
  AlertCircle,
  UserCheck,
  FileText,
  Package,
  PencilLine,
  Trash2,
  Save,
} from 'lucide-react';

type SaleChangeRequestRow = SaleChangeRequest & {
  sale_id?: string | null;
  request_data?: Record<string, unknown> | null;
  sales?: {
    sale_number?: string | null;
    customer_name?: string | null;
    customer_phone?: string | null;
    total_amount?: number | null;
    total_profit?: number | null;
    discount?: number | null;
    final_amount?: number | null;
    payment_method?: Sale['payment_method'] | null;
    status?: Sale['status'] | null;
  } | null;
  requested_by_profile?: {
    full_name?: string | null;
    username?: string | null;
  } | null;
  reviewed_by_profile?: {
    full_name?: string | null;
    username?: string | null;
  } | null;
};

type RequestEditForm = {
  customer_name: string;
  customer_phone: string;
  total_amount: number;
  total_profit: number;
  discount: number;
  final_amount: number;
  payment_method: Sale['payment_method'];
  status: Sale['status'];
  reason: string;
};

type ComparisonField = {
  key:
    | 'customer_name'
    | 'customer_phone'
    | 'total_amount'
    | 'total_profit'
    | 'discount'
    | 'final_amount'
    | 'payment_method'
    | 'status';
  label: string;
  kind: 'text' | 'currency' | 'payment' | 'status';
};

const comparisonFields: ComparisonField[] = [
  { key: 'customer_name', label: 'Customer Name', kind: 'text' },
  { key: 'customer_phone', label: 'Customer Phone', kind: 'text' },
  { key: 'total_amount', label: 'Total Amount', kind: 'currency' },
  { key: 'total_profit', label: 'Total Profit', kind: 'currency' },
  { key: 'discount', label: 'Discount', kind: 'currency' },
  { key: 'final_amount', label: 'Final Amount', kind: 'currency' },
  { key: 'payment_method', label: 'Payment Method', kind: 'payment' },
  { key: 'status', label: 'Status', kind: 'status' },
];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function buildSaleUpdatePayload(requestData: unknown): Record<string, unknown> {
  if (!isPlainObject(requestData)) return {};

  const allowedSaleFields = [
    'customer_name',
    'customer_phone',
    'total_amount',
    'total_profit',
    'discount',
    'final_amount',
    'payment_method',
    'status',
  ] as const;

  const payload: Record<string, unknown> = {};
  allowedSaleFields.forEach((field) => {
    if (field in requestData) {
      payload[field] = requestData[field];
    }
  });

  return payload;
}

function getRequestFormData(request: SaleChangeRequestRow): RequestEditForm {
  const data = isPlainObject(request.request_data) ? request.request_data : {};

  return {
    customer_name:
      typeof data.customer_name === 'string'
        ? data.customer_name
        : request.sales?.customer_name || '',
    customer_phone: typeof data.customer_phone === 'string' ? data.customer_phone : '',
    total_amount: typeof data.total_amount === 'number' ? data.total_amount : 0,
    total_profit: typeof data.total_profit === 'number' ? data.total_profit : 0,
    discount: typeof data.discount === 'number' ? data.discount : 0,
    final_amount: typeof data.final_amount === 'number' ? data.final_amount : 0,
    payment_method:
      data.payment_method === 'cash' ||
      data.payment_method === 'card' ||
      data.payment_method === 'online'
        ? data.payment_method
        : 'cash',
    status:
      data.status === 'completed' ||
      data.status === 'pending' ||
      data.status === 'cancelled'
        ? data.status
        : 'completed',
    reason: request.reason || '',
  };
}

function getStatusStyles(status: SaleChangeRequest['status']) {
  switch (status) {
    case 'pending':
      return 'bg-yellow-100 text-yellow-700 ring-1 ring-yellow-200';
    case 'approved':
      return 'bg-green-100 text-green-700 ring-1 ring-green-200';
    case 'rejected':
      return 'bg-red-100 text-red-700 ring-1 ring-red-200';
    default:
      return 'bg-gray-100 text-gray-700 ring-1 ring-gray-200';
  }
}

function formatCurrency(value: unknown) {
  if (value === null || value === undefined || value === '') return 'N/A';
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  return `${num.toLocaleString()} ؋`;
}

function formatPlain(value: unknown) {
  if (value === null || value === undefined || value === '') return 'N/A';
  return String(value);
}

function formatDisplayValue(field: ComparisonField, value: unknown) {
  if (field.kind === 'currency') return formatCurrency(value);
  if (field.kind === 'payment' || field.kind === 'status') {
    return formatPlain(value).toLowerCase().replace(/_/g, ' ');
  }
  return formatPlain(value);
}

function getFieldValue(
  source: Record<string, unknown> | null | undefined,
  key: ComparisonField['key']
) {
  if (!source) return undefined;
  return source[key];
}

export default function ChangeRequests() {
  const { profile } = useAuth();

  const [requests, setRequests] = useState<SaleChangeRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRequest, setSelectedRequest] = useState<SaleChangeRequestRow | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [reviewNotes, setReviewNotes] = useState('');

  const [showEditModal, setShowEditModal] = useState(false);
  const [editingRequest, setEditingRequest] = useState<SaleChangeRequestRow | null>(null);
  const [editForm, setEditForm] = useState<RequestEditForm>({
    customer_name: '',
    customer_phone: '',
    total_amount: 0,
    total_profit: 0,
    discount: 0,
    final_amount: 0,
    payment_method: 'cash',
    status: 'completed',
    reason: '',
  });
  const [savingRequest, setSavingRequest] = useState(false);
  const [deletingRequestId, setDeletingRequestId] = useState<string | null>(null);

  const isAdmin = profile?.role === 'admin';

  useEffect(() => {
    if (profile?.id) {
      void fetchRequests();
    }
  }, [profile?.id, isAdmin]);

  const fetchRequests = async () => {
    try {
      setLoading(true);

      let query = supabase
        .from('sale_change_requests')
        .select(
          `
            *,
            sales:sales (
              sale_number,
              customer_name,
              customer_phone,
              total_amount,
              total_profit,
              discount,
              final_amount,
              payment_method,
              status
            ),
            requested_by_profile:profiles!sale_change_requests_requested_by_fkey ( full_name, username ),
            reviewed_by_profile:profiles!sale_change_requests_reviewed_by_fkey ( full_name, username )
          `
        )
        .order('created_at', { ascending: false });

      if (!isAdmin && profile?.id) {
        query = query.eq('requested_by', profile.id);
      }

      const { data, error } = await query;

      if (error) throw error;

      setRequests((data as SaleChangeRequestRow[]) || []);
    } catch (error) {
      console.error('Error fetching change requests:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleReview = async (
    request: SaleChangeRequestRow,
    status: 'approved' | 'rejected',
    notes: string
  ) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (status === 'approved') {
        const updatePayload = buildSaleUpdatePayload(request.request_data);

        if (request.sale_id && Object.keys(updatePayload).length > 0) {
          const { error: saleUpdateError } = await supabase
            .from('sales')
            .update(updatePayload)
            .eq('id', request.sale_id);

          if (saleUpdateError) throw saleUpdateError;
        }
      }

      const { error } = await supabase
        .from('sale_change_requests')
        .update({
          status,
          review_notes: notes,
          reviewed_by: user?.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', request.id);

      if (error) throw error;

      await fetchRequests();
      setShowModal(false);
      setSelectedRequest(null);
      setReviewNotes('');
    } catch (error) {
      console.error('Error reviewing request:', error);
      alert('Error processing request.');
    }
  };

  const openEditRequest = (request: SaleChangeRequestRow) => {
    setEditingRequest(request);
    setEditForm(getRequestFormData(request));
    setShowEditModal(true);
  };

  const saveRequestChanges = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingRequest) return;

    if (!editingRequest.requested_by || editingRequest.requested_by !== profile?.id) {
      alert('You can only edit your own requests.');
      return;
    }

    if (editingRequest.status !== 'pending') {
      alert('Only pending requests can be edited.');
      return;
    }

    setSavingRequest(true);

    try {
      const updatedRequestData = {
        sale_number: editingRequest.sales?.sale_number || null,
        customer_name: editForm.customer_name.trim() || null,
        customer_phone: editForm.customer_phone.trim() || null,
        total_amount: Number(editForm.total_amount || 0),
        total_profit: Number(editForm.total_profit || 0),
        discount: Number(editForm.discount || 0),
        final_amount: Number(editForm.final_amount || 0),
        payment_method: editForm.payment_method,
        status: editForm.status,
      };

      const { error } = await supabase
        .from('sale_change_requests')
        .update({
          request_data: updatedRequestData,
          reason: editForm.reason.trim(),
        })
        .eq('id', editingRequest.id)
        .eq('requested_by', profile?.id)
        .eq('status', 'pending');

      if (error) throw error;

      setShowEditModal(false);
      setEditingRequest(null);
      await fetchRequests();
      alert('Request updated successfully.');
    } catch (error) {
      console.error('Error updating change request:', error);
      alert('Failed to update request.');
    } finally {
      setSavingRequest(false);
    }
  };

  const deleteRequest = async (request: SaleChangeRequestRow) => {
    if (!request.requested_by || request.requested_by !== profile?.id) {
      alert('You can only delete your own requests.');
      return;
    }

    if (request.status !== 'pending') {
      alert('Only pending requests can be deleted.');
      return;
    }

    const confirmDelete = window.confirm('Delete this change request?');
    if (!confirmDelete) return;

    try {
      setDeletingRequestId(request.id);

      const { error } = await supabase
        .from('sale_change_requests')
        .delete()
        .eq('id', request.id)
        .eq('requested_by', profile?.id)
        .eq('status', 'pending');

      if (error) throw error;

      await fetchRequests();
    } catch (error) {
      console.error('Error deleting request:', error);
      alert('Failed to delete request.');
    } finally {
      setDeletingRequestId(null);
    }
  };

  const filteredRequests = useMemo(() => {
    const search = searchTerm.toLowerCase();

    return requests.filter((req) => {
      const saleNumber = req.sales?.sale_number?.toLowerCase() || '';
      const requestType = req.request_type?.toLowerCase() || '';
      const status = req.status?.toLowerCase() || '';
      const reason = req.reason?.toLowerCase() || '';
      const requestedBy =
        req.requested_by_profile?.full_name?.toLowerCase() ||
        req.requested_by_profile?.username?.toLowerCase() ||
        '';

      return (
        saleNumber.includes(search) ||
        requestType.includes(search) ||
        status.includes(search) ||
        reason.includes(search) ||
        requestedBy.includes(search)
      );
    });
  }, [requests, searchTerm]);

  const pendingCount = requests.filter((r) => r.status === 'pending').length;
  const approvedCount = requests.filter((r) => r.status === 'approved').length;
  const rejectedCount = requests.filter((r) => r.status === 'rejected').length;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-700 p-6 text-white shadow-lg">
        <div className="flex items-start justify-between gap-6">
          <div>
            <h1 className="text-3xl font-bold">Sale Change Requests</h1>
            <p className="mt-2 max-w-2xl text-indigo-100">
              {isAdmin
                ? 'Review all submitted sale change requests.'
                : 'View and manage your own submitted requests.'}
            </p>
          </div>
          <div className="hidden items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 backdrop-blur sm:flex">
            <FileText className="h-5 w-5" />
            <div>
              <p className="text-xs uppercase tracking-wider text-indigo-100">Total Requests</p>
              <p className="text-xl font-semibold">{requests.length}</p>
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl bg-white/10 p-4 backdrop-blur">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-yellow-400/20">
                <Clock className="h-6 w-6 text-yellow-200" />
              </div>
              <div>
                <p className="text-sm text-indigo-100">Pending</p>
                <p className="text-2xl font-bold">{pendingCount}</p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white/10 p-4 backdrop-blur">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-400/20">
                <Check className="h-6 w-6 text-green-200" />
              </div>
              <div>
                <p className="text-sm text-indigo-100">Approved</p>
                <p className="text-2xl font-bold">{approvedCount}</p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white/10 p-4 backdrop-blur">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-400/20">
                <X className="h-6 w-6 text-red-200" />
              </div>
              <div>
                <p className="text-sm text-indigo-100">Rejected</p>
                <p className="text-2xl font-bold">{rejectedCount}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search by sale number, request type, status, reason, or requester..."
          className="w-full rounded-2xl border border-gray-200 bg-white py-3 pl-11 pr-4 shadow-sm outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
        />
      </div>

      {loading ? (
        <div className="flex h-64 items-center justify-center rounded-3xl border border-gray-100 bg-white shadow-sm">
          <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-indigo-600" />
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Sale
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Type
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Reason
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Requested By
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Status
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
                {filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-10 text-center text-gray-500">
                      No change requests found
                    </td>
                  </tr>
                ) : (
                  filteredRequests.map((req) => {
                    const canManageOwn =
                      !isAdmin &&
                      req.requested_by === profile?.id &&
                      req.status === 'pending';

                    return (
                      <tr key={req.id} className="transition hover:bg-gray-50/80">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="font-semibold text-indigo-600">
                            {req.sales?.sale_number || 'N/A'}
                          </span>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="inline-flex rounded-full bg-gray-100 px-3 py-1 text-sm capitalize text-gray-700">
                            {req.request_type}
                          </span>
                        </td>

                        <td className="px-6 py-4">
                          <span className="block max-w-xs truncate text-sm text-gray-600">
                            {req.reason || 'N/A'}
                          </span>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                          {req.requested_by_profile?.username ||
                            req.requested_by_profile?.full_name ||
                            'N/A'}
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyles(
                              req.status
                            )}`}
                          >
                            {req.status}
                          </span>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {new Date(req.created_at).toLocaleDateString()}
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <div className="flex items-center justify-end gap-2">
                            {canManageOwn && (
                              <>
                                <button
                                  onClick={() => openEditRequest(req)}
                                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2 font-medium text-amber-700 transition hover:bg-amber-50"
                                  type="button"
                                >
                                  <PencilLine className="h-4 w-4" />
                                  Edit
                                </button>

                                <button
                                  onClick={() => deleteRequest(req)}
                                  disabled={deletingRequestId === req.id}
                                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2 font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                                  type="button"
                                >
                                  <Trash2 className="h-4 w-4" />
                                  {deletingRequestId === req.id ? 'Deleting...' : 'Delete'}
                                </button>
                              </>
                            )}

                            <button
                              onClick={() => {
                                setSelectedRequest(req);
                                setReviewNotes(req.review_notes || '');
                                setShowModal(true);
                              }}
                              className="inline-flex items-center gap-2 rounded-xl px-4 py-2 font-medium text-indigo-600 transition hover:bg-indigo-50"
                              type="button"
                            >
                              <Eye className="h-4 w-4" />
                              Review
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

      {showModal && selectedRequest && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center px-4 py-8">
            <div
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
              onClick={() => setShowModal(false)}
            />

            <div className="relative w-full max-w-6xl overflow-hidden rounded-3xl bg-white shadow-2xl">
              <div className="border-b border-gray-100 bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-5 text-white">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm uppercase tracking-[0.2em] text-indigo-100">
                      Change Request Review
                    </p>
                    <h3 className="mt-1 text-2xl font-bold">
                      {selectedRequest.sales?.sale_number || 'N/A'}
                    </h3>
                  </div>

                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                      selectedRequest.status === 'pending'
                        ? 'bg-yellow-400/20 text-yellow-100'
                        : selectedRequest.status === 'approved'
                          ? 'bg-green-400/20 text-green-100'
                          : 'bg-red-400/20 text-red-100'
                    }`}
                  >
                    {selectedRequest.status}
                  </span>
                </div>
              </div>

              <div className="max-h-[80vh] overflow-y-auto p-6">
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Sale Number
                    </p>
                    <p className="mt-1 text-base font-semibold text-gray-900">
                      {selectedRequest.sales?.sale_number || 'N/A'}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Requested By
                    </p>
                    <p className="mt-1 text-base font-semibold text-gray-900">
                      {selectedRequest.requested_by_profile?.username ||
                        selectedRequest.requested_by_profile?.full_name ||
                        'N/A'}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Request Type
                    </p>
                    <p className="mt-1 text-base font-semibold text-gray-900 capitalize">
                      {selectedRequest.request_type}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Submitted
                    </p>
                    <p className="mt-1 text-base font-semibold text-gray-900">
                      {new Date(selectedRequest.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-gray-100 bg-white p-5">
                  <div className="mb-3 flex items-center gap-2">
                    <FileText className="h-5 w-5 text-indigo-600" />
                    <p className="text-sm font-semibold text-gray-900">Reason</p>
                  </div>
                  <p className="whitespace-pre-wrap text-sm leading-6 text-gray-700">
                    {selectedRequest.reason || 'N/A'}
                  </p>
                </div>

                <div className="mt-4 rounded-3xl border border-gray-100 bg-gray-50 p-5">
                  <div className="mb-5 flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100">
                      <Package className="h-5 w-5 text-indigo-600" />
                    </div>
                    <div>
                      <h4 className="text-lg font-semibold text-gray-900">Old vs New Values</h4>
                      <p className="text-sm text-gray-600">
                        Compare the current sale data with the proposed update.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {comparisonFields.map((field) => {
                      const oldValue = getFieldValue(selectedRequest.sales, field.key);
                      const newValue = getFieldValue(
                        isPlainObject(selectedRequest.request_data)
                          ? selectedRequest.request_data
                          : undefined,
                        field.key
                      );

                      const oldDisplay = formatDisplayValue(field, oldValue);
                      const newDisplay = formatDisplayValue(field, newValue);
                      const changed = oldDisplay !== newDisplay;

                      return (
                        <div
                          key={field.key}
                          className="grid gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm lg:grid-cols-[0.9fr_1fr_1fr]"
                        >
                          <div className="flex items-center justify-between gap-3 lg:flex-col lg:items-start lg:justify-start">
                            <div>
                              <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                Field
                              </p>
                              <p className="mt-1 text-sm font-semibold text-gray-900">
                                {field.label}
                              </p>
                            </div>

                            {changed ? (
                              <span className="inline-flex rounded-full bg-amber-100 px-3 py-1 text-[11px] font-semibold text-amber-700">
                                Changed
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                                Unchanged
                              </span>
                            )}
                          </div>

                          <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                              Old Value
                            </p>
                            <p className="mt-2 break-words text-sm font-semibold text-gray-900">
                              {oldDisplay}
                            </p>
                          </div>

                          <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                              New Value
                            </p>
                            <p className="mt-2 break-words text-sm font-semibold text-indigo-900">
                              {newDisplay}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {selectedRequest.status !== 'pending' ? (
                  <div className="mt-4 rounded-3xl border border-gray-100 bg-gray-50 p-5">
                    <div className="flex items-center gap-3 text-gray-700">
                      <AlertCircle className="h-5 w-5" />
                      <span className="font-medium">
                        This request has already been {selectedRequest.status}.
                      </span>
                    </div>

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <div className="rounded-2xl bg-white p-4">
                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                          Reviewed By
                        </p>
                        <p className="mt-1 font-semibold text-gray-900">
                          {selectedRequest.reviewed_by_profile?.username ||
                            selectedRequest.reviewed_by_profile?.full_name ||
                            'System / Unknown'}
                        </p>
                      </div>

                      <div className="rounded-2xl bg-white p-4">
                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                          Reviewed At
                        </p>
                        <p className="mt-1 font-semibold text-gray-900">
                          {selectedRequest.reviewed_at
                            ? new Date(selectedRequest.reviewed_at).toLocaleString()
                            : 'N/A'}
                        </p>
                      </div>
                    </div>

                    {selectedRequest.review_notes && (
                      <div className="mt-4 rounded-2xl bg-white p-4">
                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                          Review Notes
                        </p>
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-700">
                          {selectedRequest.review_notes}
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  isAdmin && (
                    <div className="mt-6 rounded-3xl border border-gray-100 bg-gradient-to-br from-gray-50 to-white p-5 shadow-sm">
                      <div className="mb-5 flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100">
                          <UserCheck className="h-5 w-5 text-indigo-600" />
                        </div>
                        <div>
                          <h4 className="text-lg font-semibold text-gray-900">Review Decision</h4>
                          <p className="text-sm text-gray-600">
                            Add notes before approving or rejecting this request.
                          </p>
                        </div>
                      </div>

                      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
                        <div className="rounded-2xl border border-gray-200 bg-white p-4">
                          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                            Request Summary
                          </p>
                          <div className="mt-3 space-y-3">
                            <div className="flex items-center justify-between rounded-xl bg-gray-50 px-4 py-3">
                              <span className="text-sm text-gray-600">Sale</span>
                              <span className="font-semibold text-gray-900">
                                {selectedRequest.sales?.sale_number || 'N/A'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between rounded-xl bg-gray-50 px-4 py-3">
                              <span className="text-sm text-gray-600">Requested By</span>
                              <span className="font-semibold text-gray-900">
                                {selectedRequest.requested_by_profile?.username ||
                                  selectedRequest.requested_by_profile?.full_name ||
                                  'N/A'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between rounded-xl bg-gray-50 px-4 py-3">
                              <span className="text-sm text-gray-600">Type</span>
                              <span className="font-semibold text-gray-900 capitalize">
                                {selectedRequest.request_type}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-2xl border border-gray-200 bg-white p-4">
                          <label className="mb-2 block text-sm font-medium text-gray-700">
                            Review Notes
                          </label>
                          <textarea
                            value={reviewNotes}
                            onChange={(e) => setReviewNotes(e.target.value)}
                            className="min-h-[210px] w-full rounded-2xl border border-gray-300 bg-gray-50 px-4 py-3 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-100"
                            placeholder="Add your review notes..."
                          />
                        </div>
                      </div>

                      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                        <button
                          onClick={() => handleReview(selectedRequest, 'approved', reviewNotes)}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-green-600 px-5 py-3 font-semibold text-white shadow-lg transition hover:bg-green-700"
                          type="button"
                        >
                          <Check className="h-5 w-5" />
                          Approve
                        </button>

                        <button
                          onClick={() => handleReview(selectedRequest, 'rejected', reviewNotes)}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-red-600 px-5 py-3 font-semibold text-white shadow-lg transition hover:bg-red-700"
                          type="button"
                        >
                          <X className="h-5 w-5" />
                          Reject
                        </button>
                      </div>
                    </div>
                  )
                )}

                <div className="mt-6">
                  <button
                    onClick={() => {
                      setShowModal(false);
                      setSelectedRequest(null);
                      setReviewNotes('');
                    }}
                    className="w-full rounded-2xl border border-gray-300 px-6 py-3 font-semibold text-gray-700 transition hover:bg-gray-50"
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

      {showEditModal && editingRequest && (
        <div className="fixed inset-0 z-[60] overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center px-4 py-8">
            <div
              className="fixed inset-0 bg-gray-950/60 backdrop-blur-sm"
              onClick={() => setShowEditModal(false)}
            />

            <div className="relative w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-2xl">
              <div className="bg-gradient-to-r from-amber-600 to-orange-600 px-6 py-5 text-white">
                <h3 className="text-2xl font-bold">Edit Your Change Request</h3>
                <p className="mt-1 text-sm text-amber-100">
                  Update your pending request before admin review.
                </p>
              </div>

              <form onSubmit={saveRequestChanges} className="space-y-5 p-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                      Customer Name
                    </label>
                    <input
                      type="text"
                      value={editForm.customer_name}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, customer_name: e.target.value }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                      Customer Phone
                    </label>
                    <input
                      type="text"
                      value={editForm.customer_phone}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, customer_phone: e.target.value }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                      Payment Method
                    </label>
                    <select
                      value={editForm.payment_method}
                      onChange={(e) =>
                        setEditForm((prev) => ({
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
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                      Status
                    </label>
                    <select
                      value={editForm.status}
                      onChange={(e) =>
                        setEditForm((prev) => ({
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
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                      Total Amount
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={editForm.total_amount}
                      onChange={(e) =>
                        setEditForm((prev) => ({
                          ...prev,
                          total_amount: Number(e.target.value || 0),
                        }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                      Total Profit
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={editForm.total_profit}
                      onChange={(e) =>
                        setEditForm((prev) => ({
                          ...prev,
                          total_profit: Number(e.target.value || 0),
                        }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                      Discount
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={editForm.discount}
                      onChange={(e) =>
                        setEditForm((prev) => ({
                          ...prev,
                          discount: Number(e.target.value || 0),
                        }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                      Final Amount
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={editForm.final_amount}
                      onChange={(e) =>
                        setEditForm((prev) => ({
                          ...prev,
                          final_amount: Number(e.target.value || 0),
                        }))
                      }
                      className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Reason for Change
                  </label>
                  <textarea
                    value={editForm.reason}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, reason: e.target.value }))
                    }
                    rows={4}
                    className="w-full rounded-2xl border border-gray-300 px-4 py-3 outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                    placeholder="Explain why this request should be updated..."
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border border-gray-300 px-6 py-3 font-semibold text-gray-700 transition hover:bg-gray-50"
                  >
                    <X className="h-4 w-4" />
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={savingRequest}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-600 to-orange-600 px-6 py-3 font-semibold text-white shadow-lg transition hover:from-amber-700 hover:to-orange-700 disabled:opacity-70"
                  >
                    <Save className="h-4 w-4" />
                    {savingRequest ? 'Saving...' : 'Save Request'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}