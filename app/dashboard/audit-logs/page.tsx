// app/dashboard/audit-logs/page.tsx

'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { Search, Filter, Eye, Clock3, Database, Info, ArrowRightLeft } from 'lucide-react';

/* ---------------- TYPES ---------------- */

type AuditAction = 'INSERT' | 'UPDATE' | 'DELETE';

type AuditLog = {
  id: string;
  table_name: string;
  record_id?: string;
  action_type: AuditAction;
  old_values?: unknown;
  new_values?: unknown;
  performed_by?: string;
  username?: string;
  created_at: string;
};

/* ---------------- HELPERS ---------------- */

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const toRecord = (value: unknown): Record<string, unknown> => {
  return isPlainObject(value) ? value : {};
};

const formatValue = (value: unknown): string => {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);

  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
};

const getActionColor = (action: AuditAction) => {
  switch (action) {
    case 'INSERT':
      return 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200';
    case 'UPDATE':
      return 'bg-blue-100 text-blue-700 ring-1 ring-blue-200';
    case 'DELETE':
      return 'bg-rose-100 text-rose-700 ring-1 ring-rose-200';
    default:
      return 'bg-gray-100 text-gray-700 ring-1 ring-gray-200';
  }
};

const getActionIcon = (action: AuditAction) => {
  switch (action) {
    case 'INSERT':
      return '＋';
    case 'UPDATE':
      return '↻';
    case 'DELETE':
      return '−';
    default:
      return '•';
  }
};

const getChangedFields = (oldValues?: unknown, newValues?: unknown) => {
  const oldObj = toRecord(oldValues);
  const newObj = toRecord(newValues);

  const keys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)]);
  const changed: { key: string; oldValue: unknown; newValue: unknown }[] = [];

  keys.forEach((key) => {
    const oldValue = oldObj[key];
    const newValue = newObj[key];

    if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
      changed.push({ key, oldValue, newValue });
    }
  });

  return changed;
};

function ValueBlock({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">{label}</p>
      {isPlainObject(value) ? (
        <div className="mt-3 space-y-3">
          {Object.keys(value).length === 0 ? (
            <p className="text-sm text-gray-500">No data</p>
          ) : (
            Object.entries(value).map(([key, val]) => (
              <div key={key} className="rounded-xl bg-gray-50 px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  {key}
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-800">
                  {formatValue(val)}
                </p>
              </div>
            ))
          )}
        </div>
      ) : (
        <p className="mt-2 whitespace-pre-wrap break-words text-sm text-gray-800">
          {formatValue(value)}
        </p>
      )}
    </div>
  );
}

export default function AuditLogs() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    void fetchLogs();
  }, []);

  const fetchLogs = async () => {
    try {
      setLoading(true);

      const { data, error } = await supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;

      setLogs((data as AuditLog[]) || []);
    } catch (error) {
      console.error('Error fetching audit logs:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredLogs = useMemo(() => {
    const search = searchTerm.toLowerCase();

    return logs.filter((log) => {
      const matchesSearch =
        log.table_name?.toLowerCase().includes(search) ||
        log.username?.toLowerCase().includes(search) ||
        log.action_type?.toLowerCase().includes(search) ||
        log.record_id?.toLowerCase().includes(search);

      const matchesFilter = actionFilter === 'all' || log.action_type === actionFilter;

      return matchesSearch && matchesFilter;
    });
  }, [logs, searchTerm, actionFilter]);

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 p-6 text-white/90 backdrop-blur shadow-lg">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200">
              <Database className="h-3.5 w-3.5" />
              System Activity
            </div>
            <h1 className="mt-3 text-3xl font-bold">Audit Logs</h1>
            <p className="mt-2 max-w-2xl text-slate-300">
              Track every insert, update, and delete with old and new values side by side.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-white/10 px-4 py-3 text-center backdrop-blur">
              <p className="text-xs uppercase tracking-wider text-slate-300">Logs</p>
              <p className="mt-1 text-xl font-bold">{logs.length}</p>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-3 text-center backdrop-blur">
              <p className="text-xs uppercase tracking-wider text-slate-300">Filtered</p>
              <p className="mt-1 text-xl font-bold">{filteredLogs.length}</p>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-3 text-center backdrop-blur">
              <p className="text-xs uppercase tracking-wider text-slate-300">Latest</p>
              <p className="mt-1 text-xl font-bold">
                {logs.length ? new Date(logs[0].created_at).toLocaleDateString() : '—'}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-[1fr_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search logs..."
            className="w-full rounded-2xl border border-gray-200 bg-white py-3 pl-11 pr-4 shadow-sm outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          />
        </div>

        <div className="relative min-w-[220px]">
          <Filter className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="w-full appearance-none rounded-2xl border border-gray-200 bg-white py-3 pl-11 pr-10 shadow-sm outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          >
            <option value="all">All Actions</option>
            <option value="INSERT">Insert</option>
            <option value="UPDATE">Update</option>
            <option value="DELETE">Delete</option>
          </select>
        </div>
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
                    Action
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Table
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Record ID
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    User
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Timestamp
                  </th>
                  <th className="px-6 py-4 text-right text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Details
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-gray-500">
                      No audit logs found
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => (
                    <tr key={log.id} className="transition hover:bg-gray-50/80">
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${getActionColor(
                            log.action_type
                          )}`}
                        >
                          <span>{getActionIcon(log.action_type)}</span>
                          {log.action_type}
                        </span>
                      </td>

                      <td className="px-6 py-4 capitalize text-gray-900">{log.table_name}</td>

                      <td className="px-6 py-4 font-mono text-sm text-gray-500">
                        {log.record_id ? `${log.record_id.slice(0, 8)}...` : 'N/A'}
                      </td>

                      <td className="px-6 py-4 text-gray-700">{log.username || 'System'}</td>

                      <td className="px-6 py-4 text-sm text-gray-500">
                        {new Date(log.created_at).toLocaleString()}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => {
                            setSelectedLog(log);
                            setShowModal(true);
                          }}
                          className="inline-flex items-center gap-2 rounded-xl px-4 py-2 font-medium text-indigo-600 transition hover:bg-indigo-50"
                        >
                          <Eye className="h-4 w-4" />
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && selectedLog && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center px-4 py-8">
            <div
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
              onClick={() => setShowModal(false)}
            />

            <div className="relative w-full max-w-5xl overflow-hidden rounded-3xl bg-white shadow-2xl">
              <div className="border-b border-gray-100 bg-gradient-to-r from-slate-900 to-indigo-900 px-6 py-5 text-white">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200">
                      <Info className="h-3.5 w-3.5" />
                      Audit Entry
                    </div>
                    <h3 className="mt-3 text-2xl font-bold">{selectedLog.table_name}</h3>
                    <p className="mt-1 text-sm text-slate-300">
                      Record ID: {selectedLog.record_id || 'N/A'} · User:{' '}
                      {selectedLog.username || 'System'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${getActionColor(
                        selectedLog.action_type
                      )}`}
                    >
                      {selectedLog.action_type}
                    </span>
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-slate-100">
                      <Clock3 className="h-3.5 w-3.5" />
                      {new Date(selectedLog.created_at).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              <div className="max-h-[80vh] overflow-y-auto p-6">
                {selectedLog.action_type === 'UPDATE' && (
                  <div className="mb-5 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
                    <div className="flex items-center gap-2 text-indigo-700">
                      <ArrowRightLeft className="h-4 w-4" />
                      <p className="text-sm font-semibold">
                        {getChangedFields(selectedLog.old_values, selectedLog.new_values).length}{' '}
                        field(s) changed
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {getChangedFields(selectedLog.old_values, selectedLog.new_values).map((item) => (
                        <span
                          key={item.key}
                          className="rounded-full bg-white px-3 py-1 text-xs font-medium text-indigo-700 ring-1 ring-indigo-200"
                        >
                          {item.key}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {selectedLog.action_type !== 'UPDATE' && (
                  <div className="mb-5 rounded-2xl border border-gray-200 bg-gray-50 p-4">
                    <p className="text-sm text-gray-700">
                      {selectedLog.action_type === 'INSERT'
                        ? 'This record was created with the following values.'
                        : 'This record was deleted. The old values are shown below.'}
                    </p>
                  </div>
                )}

                {selectedLog.action_type === 'INSERT' && (
                  <div className="grid gap-4">
                    <ValueBlock label="New Values" value={selectedLog.new_values} />
                  </div>
                )}

                {selectedLog.action_type === 'DELETE' && (
                  <div className="grid gap-4">
                    <ValueBlock label="Old Values" value={selectedLog.old_values} />
                  </div>
                )}

                {selectedLog.action_type === 'UPDATE' && (
                  <div className="grid gap-6 lg:grid-cols-2">
                    <ValueBlock label="Old Values" value={selectedLog.old_values} />
                    <ValueBlock label="New Values" value={selectedLog.new_values} />
                  </div>
                )}

                {selectedLog.action_type === 'UPDATE' && (
                  <div className="mt-6 rounded-3xl border border-gray-200 bg-white p-5 shadow-sm">
                    <h4 className="text-lg font-semibold text-gray-900">Field-by-field changes</h4>
                    <div className="mt-4 space-y-3">
                      {getChangedFields(selectedLog.old_values, selectedLog.new_values).length === 0 ? (
                        <p className="text-sm text-gray-500">No detectable field differences.</p>
                      ) : (
                        getChangedFields(selectedLog.old_values, selectedLog.new_values).map((change) => (
                          <div
                            key={change.key}
                            className="grid gap-3 rounded-2xl border border-gray-100 bg-gray-50 p-4 md:grid-cols-[180px_1fr_1fr]"
                          >
                            <div>
                              <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                Field
                              </p>
                              <p className="mt-1 font-medium text-gray-900">{change.key}</p>
                            </div>

                            <div className="rounded-2xl bg-white p-3">
                              <p className="text-xs font-semibold uppercase tracking-wider text-rose-500">
                                Old
                              </p>
                              <pre className="mt-2 whitespace-pre-wrap break-words text-sm text-gray-700">
                                {formatValue(change.oldValue)}
                              </pre>
                            </div>

                            <div className="rounded-2xl bg-white p-3">
                              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-500">
                                New
                              </p>
                              <pre className="mt-2 whitespace-pre-wrap break-words text-sm text-gray-700">
                                {formatValue(change.newValue)}
                              </pre>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                <div className="mt-6 flex justify-end">
                  <button
                    onClick={() => {
                      setShowModal(false);
                      setSelectedLog(null);
                    }}
                    className="rounded-2xl border border-gray-300 px-6 py-3 font-semibold text-gray-700 transition hover:bg-gray-50"
                  >
                    Close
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