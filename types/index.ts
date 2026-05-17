// types/index.ts

export type Profile = {
  id: string;
  username: string;
  full_name: string;
  role: 'admin' | 'shopkeeper';
  avatar_url?: string | null;
  is_active: boolean;
  email?: string | null;
  created_at: string;
  updated_at: string;
};

export type Category = {
  id: string;
  name: string;
  description?: string | null;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
};

export type Item = {
  id: string;
  item_code: string;
  name: string;
  description?: string | null;
  category_id?: string | null;
  purchase_price: number;
  sale_price: number;
  stock_quantity: number;
  image_path?: string | null;
  is_active: boolean;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
};

export type Sale = {
  id: string;
  sale_number: string;
  customer_name?: string | null;
  customer_phone?: string | null;
  total_amount: number;
  total_profit: number;
  discount?: number | null;
  final_amount: number;
  payment_method: 'cash' | 'card' | 'online';
  status: 'completed' | 'pending' | 'cancelled';
  sold_by?: string | null;
  created_at: string;
  updated_at: string;
};

export type SaleItem = {
  id: string;
  sale_id: string;
  item_id: string;
  item_name: string;
  item_code: string;
  quantity: number;
  unit_price: number;
  purchase_price: number;
  subtotal: number;
  profit: number;
  created_at: string;
};

export type SaleChangeRequest = {
  id: string;
  sale_id: string;
  request_type: 'update' | 'delete' | 'create';
  request_data?: unknown;
  reason?: string | null;
  status: 'pending' | 'approved' | 'rejected';
  requested_by?: string | null;
  reviewed_by?: string | null;
  review_notes?: string | null;
  created_at: string;
  reviewed_at?: string | null;
};

export type AuditLog = {
  id: string;
  table_name: string;
  record_id?: string | null;
  action_type: 'INSERT' | 'UPDATE' | 'DELETE';
  old_values?: unknown;
  new_values?: unknown;
  performed_by?: string | null;
  username?: string | null;
  created_at: string;
};

export type UserFormData = {
  email: string;
  password: string;
  username: string;
  full_name: string;
  role: 'admin' | 'shopkeeper';
};