// app/dashboard/users/page.tsx

'use client';

import { useEffect, useState } from 'react';
import type { Profile } from '../../../types';
import { Plus, Search, Edit, Trash2, AlertTriangle, X, CheckCircle2 } from 'lucide-react';

type Role = 'admin' | 'shopkeeper';

type FormDataState = {
  email: string;
  password: string;
  username: string;
  full_name: string;
  role: Role;
  is_active: boolean;
};

type ConfirmAction =
  | {
      kind: 'update';
      user: Profile;
      formData: FormDataState;
    }
  | {
      kind: 'delete';
      user: Profile;
    };

async function readApiResponse<T = Record<string, unknown>>(
  response: Response
): Promise<T & { rawText?: string }> {
  const rawText = await response.text();

  try {
    const data = rawText ? JSON.parse(rawText) : {};
    return { ...(data as T), rawText };
  } catch {
    return { rawText } as T & { rawText?: string };
  }
}

export default function Users() {
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<Profile | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const [formData, setFormData] = useState<FormDataState>({
    email: '',
    password: '',
    username: '',
    full_name: '',
    role: 'shopkeeper',
    is_active: true,
  });

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const response = await fetch('/api/users', { cache: 'no-store' });
      const data = await readApiResponse<{ users?: Profile[]; error?: string }>(response);

      if (!response.ok) {
        throw new Error(data.error || data.rawText || 'Error fetching users');
      }

      setUsers((data.users as Profile[]) || []);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Error fetching users';
      console.error('Error fetching users:', message);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      email: '',
      password: '',
      username: '',
      full_name: '',
      role: 'shopkeeper',
      is_active: true,
    });
    setEditingUser(null);
  };

  const handleEdit = (user: Profile) => {
    setEditingUser(user);
    setFormData({
      email: '',
      password: '',
      username: user.username,
      full_name: user.full_name,
      role: user.role as Role,
      is_active: user.is_active,
    });
    setShowModal(true);
  };

  const openDeleteConfirm = (user: Profile) => {
    setConfirmAction({ kind: 'delete', user });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (editingUser) {
      setConfirmAction({
        kind: 'update',
        user: editingUser,
        formData: { ...formData },
      });
      return;
    }

    try {
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: formData.email,
          password: formData.password,
          username: formData.username,
          full_name: formData.full_name,
          role: formData.role,
        }),
      });

      const data = await readApiResponse<{ error?: string; ok?: boolean }>(response);

      if (!response.ok) {
        throw new Error(data.error || data.rawText || 'Error creating user');
      }

      setShowModal(false);
      resetForm();
      fetchUsers();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Error creating user';
      console.error('Error creating user:', message);
      alert(message);
    }
  };

  const executeConfirmAction = async () => {
    if (!confirmAction) return;

    setConfirmLoading(true);

    try {
      if (confirmAction.kind === 'update') {
        const response = await fetch(`/api/users/${confirmAction.user.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            username: confirmAction.formData.username,
            full_name: confirmAction.formData.full_name,
            role: confirmAction.formData.role,
            is_active: confirmAction.formData.is_active,
          }),
        });

        const data = await readApiResponse<{ error?: string; ok?: boolean }>(response);

        if (!response.ok) {
          throw new Error(data.error || data.rawText || 'Error updating user');
        }

        setConfirmAction(null);
        setShowModal(false);
        resetForm();
        fetchUsers();
      }

      if (confirmAction.kind === 'delete') {
        const response = await fetch(`/api/users/${confirmAction.user.id}`, {
          method: 'DELETE',
        });

        const data = await readApiResponse<{ error?: string; ok?: boolean }>(response);

        if (!response.ok) {
          throw new Error(data.error || data.rawText || 'Error deleting user');
        }

        setConfirmAction(null);
        fetchUsers();
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Action failed';
      console.error('User action failed:', message);
      alert(message);
    } finally {
      setConfirmLoading(false);
    }
  };

  const filteredUsers = users.filter((user: Profile) =>
    user.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const pendingUpdate = confirmAction?.kind === 'update' ? confirmAction : null;
  const pendingDelete = confirmAction?.kind === 'delete' ? confirmAction : null;

  return (
    <div className="space-y-8">
      <div className="rounded-3xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 p-6 sm:p-8 shadow-xl">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-white/90 backdrop-blur">
              User Management
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-white">
              Manage system users and permissions
            </h1>
            <p className="max-w-2xl text-sm sm:text-base text-white/80">
              Create, update, and remove user accounts with quick access to roles and status.
            </p>
          </div>

          <button
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-6 py-3 font-semibold text-indigo-700 shadow-lg shadow-black/10 transition-transform hover:-translate-y-0.5"
          >
            <Plus className="h-5 w-5" />
            Add User
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setSearchTerm(e.target.value)
            }
            placeholder="Search users..."
            className="w-full rounded-2xl border border-gray-200 bg-gray-50 py-3.5 pl-11 pr-4 text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-3xl border border-gray-200 bg-white py-20 shadow-sm">
          <div className="flex flex-col items-center gap-4">
            <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-indigo-600" />
            <p className="text-sm font-medium text-gray-500">Loading users...</p>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-100 bg-gray-50 px-6 py-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Users</h2>
                <p className="text-sm text-gray-500">
                  {filteredUsers.length} user{filteredUsers.length === 1 ? '' : 's'} found
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-white">
                <tr className="border-b border-gray-100">
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                    User
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Username
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Role
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Status
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Created
                  </th>
                  <th className="px-6 py-4 text-right text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-14 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gray-100 text-gray-400">
                          <Search className="h-6 w-6" />
                        </div>
                        <h3 className="text-lg font-semibold text-gray-900">No users found</h3>
                        <p className="text-sm text-gray-500">
                          Try adjusting your search or add a new user.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user: Profile) => (
                    <tr key={user.id} className="transition-colors hover:bg-gray-50/80">
                      <td className="px-6 py-5 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-sm font-bold text-white shadow-sm">
                            {user.full_name?.charAt(0)?.toUpperCase() || 'U'}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-900 truncate">{user.full_name}</p>
                            <p className="text-sm text-gray-500 truncate">{user.email || 'No email'}</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-5 whitespace-nowrap">
                        <span className="rounded-full bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-700">
                          {user.username}
                        </span>
                      </td>

                      <td className="px-6 py-5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full px-3 py-1.5 text-xs font-semibold ${
                            user.role === 'admin'
                              ? 'bg-purple-100 text-purple-700'
                              : 'bg-blue-100 text-blue-700'
                          }`}
                        >
                          <span
                            className={`mr-2 h-2 w-2 rounded-full ${
                              user.role === 'admin' ? 'bg-purple-500' : 'bg-blue-500'
                            }`}
                          />
                          {user.role}
                        </span>
                      </td>

                      <td className="px-6 py-5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full px-3 py-1.5 text-xs font-semibold ${
                            user.is_active
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          <span
                            className={`mr-2 h-2 w-2 rounded-full ${
                              user.is_active ? 'bg-emerald-500' : 'bg-gray-400'
                            }`}
                          />
                          {user.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>

                      <td className="px-6 py-5 whitespace-nowrap text-sm text-gray-500">
                        {new Date(user.created_at).toLocaleDateString()}
                      </td>

                      <td className="px-6 py-5 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleEdit(user)}
                            className="inline-flex items-center justify-center rounded-xl border border-indigo-100 bg-indigo-50 p-2.5 text-indigo-600 transition-colors hover:bg-indigo-100"
                            aria-label="Edit user"
                          >
                            <Edit className="h-4 w-4" />
                          </button>

                          <button
                            onClick={() => openDeleteConfirm(user)}
                            className="inline-flex items-center justify-center rounded-xl border border-red-100 bg-red-50 p-2.5 text-red-600 transition-colors hover:bg-red-100"
                            aria-label="Delete user"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 px-4 backdrop-blur-sm">
          <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-white/10 bg-white shadow-2xl">
            <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-5">
              <h2 className="text-2xl font-bold text-white">
                {editingUser ? 'Edit User' : 'Add User'}
              </h2>
              <p className="mt-1 text-sm text-white/80">
                {editingUser
                  ? 'Update the selected user information.'
                  : 'Create a new user account and assign a role.'}
              </p>
            </div>

            <div className="p-6">
              <form onSubmit={handleSubmit} className="space-y-4">
                {!editingUser && (
                  <>
                    <div>
                      <label className="mb-2 block text-sm font-medium text-gray-700">
                        Email
                      </label>
                      <input
                        type="email"
                        placeholder="Email"
                        value={formData.email}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          setFormData({ ...formData, email: e.target.value })
                        }
                        required
                        className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3.5 text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-gray-700">
                        Password
                      </label>
                      <input
                        type="password"
                        placeholder="Password"
                        value={formData.password}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          setFormData({ ...formData, password: e.target.value })
                        }
                        required
                        className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3.5 text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Username
                  </label>
                  <input
                    type="text"
                    placeholder="Username"
                    value={formData.username}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, username: e.target.value })
                    }
                    required
                    className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3.5 text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Full Name
                  </label>
                  <input
                    type="text"
                    placeholder="Full Name"
                    value={formData.full_name}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, full_name: e.target.value })
                    }
                    required
                    className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3.5 text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Role
                  </label>
                  <select
                    value={formData.role}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                      setFormData({
                        ...formData,
                        role: e.target.value as Role,
                      })
                    }
                    className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3.5 text-gray-900 outline-none transition-all focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                  >
                    <option value="shopkeeper">Shopkeeper</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                {editingUser && (
                  <label className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3.5">
                    <input
                      type="checkbox"
                      checked={formData.is_active}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setFormData({
                          ...formData,
                          is_active: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="text-sm font-medium text-gray-700">Active</span>
                  </label>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="flex-1 rounded-2xl border border-gray-200 bg-white px-6 py-3.5 font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="flex-1 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-3.5 font-semibold text-white shadow-lg shadow-indigo-600/20 transition-transform hover:-translate-y-0.5"
                  >
                    {editingUser ? 'Review Update' : 'Create'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {(pendingUpdate || pendingDelete) && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-gray-950/70 px-4 backdrop-blur-sm">
          <div className="w-full max-w-xl overflow-hidden rounded-3xl border border-white/10 bg-white shadow-2xl">
            <div
              className={`px-6 py-5 ${
                pendingDelete
                  ? 'bg-gradient-to-r from-red-600 to-rose-600'
                  : 'bg-gradient-to-r from-emerald-600 to-teal-600'
              }`}
            >
              <div className="flex items-center gap-3 text-white">
                {pendingDelete ? (
                  <AlertTriangle className="h-7 w-7" />
                ) : (
                  <CheckCircle2 className="h-7 w-7" />
                )}
                <div>
                  <h3 className="text-2xl font-bold">
                    {pendingDelete ? 'Confirm Delete' : 'Confirm Update'}
                  </h3>
                  <p className="text-sm text-white/80">
                    {pendingDelete
                      ? 'This will permanently remove the user from the system.'
                      : 'Please review the changes before saving them.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6">
              {pendingUpdate && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                          User
                        </p>
                        <p className="mt-1 font-semibold text-gray-900">
                          {pendingUpdate.user.full_name}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                          Username
                        </p>
                        <p className="mt-1 font-semibold text-gray-900">
                          {pendingUpdate.formData.username}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                          Role
                        </p>
                        <p className="mt-1 font-semibold text-gray-900 capitalize">
                          {pendingUpdate.formData.role}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                          Status
                        </p>
                        <p className="mt-1 font-semibold text-gray-900">
                          {pendingUpdate.formData.is_active ? 'Active' : 'Inactive'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setConfirmAction(null)}
                      className="flex-1 rounded-2xl border border-gray-200 bg-white px-6 py-3.5 font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                      disabled={confirmLoading}
                    >
                      Cancel
                    </button>

                    <button
                      type="button"
                      onClick={executeConfirmAction}
                      disabled={confirmLoading}
                      className="flex-1 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-3.5 font-semibold text-white shadow-lg shadow-emerald-600/20 transition-transform hover:-translate-y-0.5 disabled:opacity-70"
                    >
                      {confirmLoading ? 'Updating...' : 'Confirm Update'}
                    </button>
                  </div>
                </div>
              )}

              {pendingDelete && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
                    <p className="font-semibold text-red-900">
                      {pendingDelete.user.full_name}
                    </p>
                    <p className="mt-1 text-sm text-red-700">
                      Username: {pendingDelete.user.username}
                    </p>
                    <p className="mt-1 text-sm text-red-700">
                      Email: {pendingDelete.user.email || 'No email'}
                    </p>
                  </div>

                  <p className="text-sm leading-6 text-gray-600">
                    This action cannot be undone. The user account and related auth record will be removed.
                  </p>

                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setConfirmAction(null)}
                      className="flex-1 rounded-2xl border border-gray-200 bg-white px-6 py-3.5 font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                      disabled={confirmLoading}
                    >
                      Cancel
                    </button>

                    <button
                      type="button"
                      onClick={executeConfirmAction}
                      disabled={confirmLoading}
                      className="flex-1 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 px-6 py-3.5 font-semibold text-white shadow-lg shadow-red-600/20 transition-transform hover:-translate-y-0.5 disabled:opacity-70"
                    >
                      {confirmLoading ? 'Deleting...' : 'Delete User'}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-gray-700"
              >
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}