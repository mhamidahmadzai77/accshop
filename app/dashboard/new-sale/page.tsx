// app/dashboard/new-sale/page.tsx
'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../contexts/AuthContext';
import type { Item, Sale } from '../../../types';
import {
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  Search,
  X,
  Save,
  CreditCard,
  Banknote,
  Globe,
  Package,
  Sparkles,
} from 'lucide-react';

type PaymentMethod = Sale['payment_method'];

type CartItem = {
  item: Item;
  quantity: number;
  subtotal: number;
  profit: number;
};

const generateSaleNumber = () => {
  const stamp = Date.now().toString().slice(-8);
  const rand = Math.floor(100 + Math.random() * 900);
  return `SAL-${stamp}-${rand}`;
};

const formatAFN = (value: number) => `${Number(value || 0).toLocaleString()} ؋`;

export default function NewSale() {
  const { profile } = useAuth();
  const router = useRouter();

  const [items, setItems] = useState<Item[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [discount, setDiscount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error' | ''; text: string }>({
    type: '',
    text: '',
  });

  useEffect(() => {
    void fetchItems();
  }, []);

  const fetchItems = async () => {
    try {
      setLoading(true);

      const { data, error } = await supabase
        .from('items')
        .select('*')
        .eq('is_active', true)
        .gt('stock_quantity', 0)
        .order('name', { ascending: true });

      if (error) throw error;
      setItems((data as Item[]) || []);
    } catch (error) {
      console.error('Error fetching items:', error);
      setMessage({
        type: 'error',
        text: 'Failed to load items.',
      });
    } finally {
      setLoading(false);
    }
  };

  const filteredItems = useMemo(() => {
    const search = searchTerm.toLowerCase();

    return items.filter((item) => {
      const name = item.name?.toLowerCase() || '';
      const code = item.item_code?.toLowerCase() || '';
      const description = item.description?.toLowerCase() || '';

      return name.includes(search) || code.includes(search) || description.includes(search);
    });
  }, [items, searchTerm]);

  const cartCount = useMemo(
    () => cart.reduce((sum, entry) => sum + entry.quantity, 0),
    [cart]
  );

  const subtotal = useMemo(
    () => cart.reduce((sum, entry) => sum + entry.subtotal, 0),
    [cart]
  );

  const totalProfit = useMemo(
    () => cart.reduce((sum, entry) => sum + entry.profit, 0),
    [cart]
  );

  const safeDiscount = Math.min(Math.max(Number(discount || 0), 0), subtotal);
  const finalAmount = Math.max(subtotal - safeDiscount, 0);
  const finalProfit = totalProfit - safeDiscount;

  const addToCart = (item: Item) => {
    if (!item.is_active) {
      setMessage({ type: 'error', text: `${item.name} is inactive.` });
      return;
    }

    if (item.stock_quantity <= 0) {
      setMessage({ type: 'error', text: `${item.name} is out of stock.` });
      return;
    }

    setCart((prev) => {
      const existing = prev.find((entry) => entry.item.id === item.id);

      if (existing) {
        if (existing.quantity >= item.stock_quantity) {
          setMessage({
            type: 'error',
            text: `No more stock available for ${item.name}.`,
          });
          return prev;
        }

        return prev.map((entry) =>
          entry.item.id === item.id
            ? {
                ...entry,
                quantity: entry.quantity + 1,
                subtotal: (entry.quantity + 1) * entry.item.sale_price,
                profit:
                  (entry.quantity + 1) *
                  (entry.item.sale_price - entry.item.purchase_price),
              }
            : entry
        );
      }

      return [
        ...prev,
        {
          item,
          quantity: 1,
          subtotal: item.sale_price,
          profit: item.sale_price - item.purchase_price,
        },
      ];
    });

    setMessage({ type: '', text: '' });
  };

  const removeFromCart = (itemId: string) => {
    setCart((prev) => prev.filter((entry) => entry.item.id !== itemId));
  };

  const updateQuantity = (itemId: string, nextQuantity: number) => {
    setCart((prev) => {
      const target = prev.find((entry) => entry.item.id === itemId);
      if (!target) return prev;

      if (nextQuantity <= 0) {
        return prev.filter((entry) => entry.item.id !== itemId);
      }

      if (nextQuantity > target.item.stock_quantity) {
        setMessage({
          type: 'error',
          text: `Cannot exceed stock quantity for ${target.item.name}.`,
        });
        return prev;
      }

      return prev.map((entry) =>
        entry.item.id === itemId
          ? {
              ...entry,
              quantity: nextQuantity,
              subtotal: nextQuantity * entry.item.sale_price,
              profit:
                nextQuantity *
                (entry.item.sale_price - entry.item.purchase_price),
            }
          : entry
      );
    });
  };

  const updateQuantityFromInput = (itemId: string, rawValue: string) => {
    const entry = cart.find((c) => c.item.id === itemId);
    if (!entry) return;

    if (rawValue.trim() === '') return;

    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) return;

    const nextQuantity = Math.floor(parsed);

    if (nextQuantity < 1) {
      setMessage({
        type: 'error',
        text: `Quantity must be at least 1 for ${entry.item.name}.`,
      });
      return;
    }

    if (nextQuantity > entry.item.stock_quantity) {
      setMessage({
        type: 'error',
        text: `Cannot exceed stock quantity for ${entry.item.name}.`,
      });
      return;
    }

    updateQuantity(itemId, nextQuantity);
    setMessage({ type: '', text: '' });
  };

  const clearCart = () => {
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setPaymentMethod('cash');
    setDiscount(0);
    setMessage({ type: '', text: '' });
  };

  const rollbackSale = async (
    saleId?: string,
    previousStocks: { id: string; stock: number }[] = []
  ) => {
    try {
      if (saleId) {
        await supabase.from('sale_items').delete().eq('sale_id', saleId);
        await supabase.from('sales').delete().eq('id', saleId);
      }

      if (previousStocks.length > 0) {
        await Promise.all(
          previousStocks.map((entry) =>
            supabase.from('items').update({ stock_quantity: entry.stock }).eq('id', entry.id)
          )
        );
      }
    } catch (rollbackError) {
      console.error('Rollback failed:', rollbackError);
    }
  };

  const handleSubmit = async () => {
    setMessage({ type: '', text: '' });

    if (!profile?.id) {
      setMessage({ type: 'error', text: 'You must be signed in to complete a sale.' });
      return;
    }

    if (cart.length === 0) {
      setMessage({ type: 'error', text: 'Please add at least one item to the cart.' });
      return;
    }

    setSaving(true);

    let createdSaleId: string | undefined;
    const previousStocks: { id: string; stock: number }[] = [];

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const itemIds = cart.map((entry) => entry.item.id);

      const { data: freshItems, error: freshItemsError } = await supabase
        .from('items')
        .select('id, stock_quantity, sale_price, purchase_price, name, item_code')
        .in('id', itemIds);

      if (freshItemsError) throw freshItemsError;

      const freshMap = new Map((freshItems || []).map((item) => [item.id, item]));

      for (const entry of cart) {
        const latest = freshMap.get(entry.item.id);
        if (!latest) {
          throw new Error(`Item not found: ${entry.item.name}`);
        }

        if (latest.stock_quantity < entry.quantity) {
          throw new Error(`Not enough stock for ${entry.item.name}.`);
        }
      }

      const saleNumber = generateSaleNumber();

      const salePayload = {
        sale_number: saleNumber,
        customer_name: customerName.trim() || null,
        customer_phone: customerPhone.trim() || null,
        total_amount: subtotal,
        total_profit: finalProfit,
        discount: safeDiscount,
        final_amount: finalAmount,
        payment_method: paymentMethod,
        status: 'completed' as const,
        sold_by: user?.id || profile.id,
      };

      const { data: saleData, error: saleError } = await supabase
        .from('sales')
        .insert(salePayload)
        .select('*')
        .single();

      if (saleError) throw saleError;
      createdSaleId = saleData.id;

      const saleItemsPayload = cart.map((entry) => {
        const latest = freshMap.get(entry.item.id)!;
        const unitSalePrice = Number(latest.sale_price || 0);
        const unitPurchasePrice = Number(latest.purchase_price || 0);

        return {
          sale_id: saleData.id,
          item_id: entry.item.id,
          item_name: latest.name,
          item_code: latest.item_code,
          quantity: entry.quantity,
          unit_price: unitSalePrice,
          purchase_price: unitPurchasePrice,
          subtotal: unitSalePrice * entry.quantity,
          profit: (unitSalePrice - unitPurchasePrice) * entry.quantity,
        };
      });

      const { error: saleItemsError } = await supabase
        .from('sale_items')
        .insert(saleItemsPayload);

      if (saleItemsError) throw saleItemsError;

      for (const entry of cart) {
        const latest = freshMap.get(entry.item.id)!;
        previousStocks.push({ id: entry.item.id, stock: Number(latest.stock_quantity) });

        const { error: rpcError } = await supabase.rpc('process_sale_item', {
          p_sale_id: saleData.id,
          p_item_id: entry.item.id,
          p_quantity: entry.quantity,
        });

        if (rpcError) throw rpcError;
      }

      setMessage({
        type: 'success',
        text: `Sale ${saleNumber} completed successfully.`,
      });

      clearCart();
      await fetchItems();
      router.replace('/dashboard/sales');
    } catch (error) {
      console.error('Error creating sale:', error);
      await rollbackSale(createdSaleId, previousStocks);
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Error creating sale. Please try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  const paymentButtons: Array<{ value: PaymentMethod; label: string; icon: ReactNode }> = [
    { value: 'cash', label: 'Cash', icon: <Banknote className="h-4 w-4" /> },
    { value: 'card', label: 'Card', icon: <CreditCard className="h-4 w-4" /> },
    { value: 'online', label: 'Online', icon: <Globe className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 p-6 shadow-xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-white/90 backdrop-blur">
              New Sale
            </div>
            <h1 className="text-3xl font-bold text-white sm:text-4xl">Create a sale</h1>
            <p className="max-w-2xl text-sm text-white/80 sm:text-base">
              Browse items as cards, add multiple products to the cart, then complete the sale with one click.
            </p>
          </div>

          <div className="rounded-2xl bg-white/15 px-5 py-4 text-white backdrop-blur">
            <p className="text-xs uppercase tracking-wider text-white/70">Cart Items</p>
            <p className="text-3xl font-bold">{cartCount}</p>
          </div>
        </div>
      </div>

      {message.text && (
        <div
          className={`rounded-2xl border p-4 ${
            message.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search items by name, code, or description..."
                className="w-full rounded-2xl border border-gray-200 bg-gray-50 py-3 pl-11 pr-4 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-100"
              />
            </div>
          </div>

          {loading ? (
            <div className="flex h-64 items-center justify-center rounded-3xl border border-gray-100 bg-white shadow-sm">
              <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-indigo-600" />
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-3xl border border-gray-200 bg-white p-10 text-center shadow-sm">
              <p className="text-lg font-semibold text-gray-900">No items found</p>
              <p className="mt-2 text-sm text-gray-500">Try a different search term.</p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredItems.map((item) => {
                const inCart = cart.find((entry) => entry.item.id === item.id);

                return (
                  <div
                    key={item.id}
                    className="flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                  >
                    <div className="flex h-28 items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50 px-4">
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-lg">
                        <Package className="h-7 w-7" />
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate text-base font-bold text-gray-900">{item.name}</h3>
                          <p className="mt-1 text-xs text-gray-500">Code: {item.item_code}</p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                            item.is_active
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {item.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-xl bg-gray-50 p-2.5">
                          <p className="font-semibold uppercase tracking-wider text-gray-500">
                            Sale Price
                          </p>
                          <p className="mt-1 text-sm font-bold text-gray-900">
                            {formatAFN(Number(item.sale_price || 0))}
                          </p>
                        </div>

                        <div className="rounded-xl bg-gray-50 p-2.5">
                          <p className="font-semibold uppercase tracking-wider text-gray-500">Stock</p>
                          <p className="mt-1 text-sm font-bold text-gray-900">{item.stock_quantity}</p>
                        </div>
                      </div>

                      <div className="mt-4">
                        <button
                          type="button"
                          onClick={() => addToCart(item)}
                          disabled={!item.is_active || item.stock_quantity <= 0}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:from-indigo-700 hover:to-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Plus className="h-4 w-4" />
                          Add To Cart
                        </button>
                      </div>

                      {inCart && (
                        <p className="mt-2 text-center text-xs font-medium text-indigo-600">
                          In cart: {inCart.quantity}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <aside className="space-y-6 lg:sticky lg:top-6 h-fit">
          <div className="rounded-3xl border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-100 px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
                  <ShoppingCart className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Cart</h2>
                  <p className="text-sm text-gray-500">{cartCount} items selected</p>
                </div>
              </div>
            </div>

            <div className="max-h-[420px] space-y-4 overflow-y-auto px-6 py-5">
              {cart.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-gray-300 p-8 text-center">
                  <p className="font-semibold text-gray-900">Cart is empty</p>
                  <p className="mt-2 text-sm text-gray-500">
                    Click <span className="font-semibold">Add To Cart</span> on any item.
                  </p>
                </div>
              ) : (
                cart.map((entry) => (
                  <div
                    key={entry.item.id}
                    className="rounded-2xl border border-gray-200 bg-gray-50 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-gray-900">{entry.item.name}</p>
                        <p className="text-xs text-gray-500">Code: {entry.item.item_code}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(entry.item.id)}
                        className="rounded-lg p-2 text-gray-400 transition hover:bg-white hover:text-red-600"
                        aria-label="Remove from cart"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-4 grid grid-cols-[auto_1fr_auto] items-end gap-3">
                      <button
                        type="button"
                        onClick={() => updateQuantity(entry.item.id, entry.quantity - 1)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-gray-700 shadow-sm transition hover:bg-gray-100"
                      >
                        <Minus className="h-4 w-4" />
                      </button>

                      <div>
                        <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500">
                          Custom
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={entry.item.stock_quantity}
                          step={1}
                          value={entry.quantity}
                          onChange={(e) => updateQuantityFromInput(entry.item.id, e.target.value)}
                          className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-center font-semibold text-gray-900 shadow-sm outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => updateQuantity(entry.item.id, entry.quantity + 1)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-gray-700 shadow-sm transition hover:bg-gray-100"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-4 flex items-center justify-between">
                      <div>
                        <p className="text-xs text-gray-500">Stock left</p>
                        <p className="font-semibold text-gray-900">{entry.item.stock_quantity}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-gray-500">Subtotal</p>
                        <p className="font-bold text-gray-900">{formatAFN(entry.subtotal)}</p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-4 border-t border-gray-100 px-6 py-5">
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Customer Name
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-2xl border border-gray-200 px-4 py-3 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                  placeholder="Optional"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Customer Phone
                </label>
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full rounded-2xl border border-gray-200 px-4 py-3 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                  placeholder="Optional"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Payment Method
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {paymentButtons.map(({ value, label, icon }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setPaymentMethod(value)}
                      className={`inline-flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-sm font-semibold transition ${
                        paymentMethod === value
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                          : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      {icon}
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Discount
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={discount}
                  onChange={(e) => setDiscount(Number(e.target.value || 0))}
                  className="w-full rounded-2xl border border-gray-200 px-4 py-3 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                />
              </div>

              <div className="rounded-2xl bg-gray-50 p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Subtotal</span>
                  <span className="font-semibold text-gray-900">{formatAFN(subtotal)}</span>
                </div>
                <div className="mt-2 flex items-center justify-between text-sm">
                  <span className="text-gray-600">Discount</span>
                  <span className="font-semibold text-red-600">-{formatAFN(safeDiscount)}</span>
                </div>
                <div className="mt-2 flex items-center justify-between text-sm">
                  <span className="text-gray-600">Final Amount</span>
                  <span className="font-semibold text-indigo-700">{formatAFN(finalAmount)}</span>
                </div>
                <div className="mt-2 flex items-center justify-between text-sm">
                  <span className="text-gray-600">Total Profit</span>
                  <span className="font-semibold text-emerald-600">{formatAFN(finalProfit)}</span>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={clearCart}
                  disabled={cart.length === 0 || saving}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border border-gray-200 px-4 py-3 font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                  Clear
                </button>

                <button
                  type="button"
                  onClick={() => void handleSubmit()}
                  disabled={cart.length === 0 || saving}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-green-600 to-emerald-600 px-4 py-3 font-semibold text-white shadow-lg shadow-green-600/20 transition hover:from-green-700 hover:to-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {saving ? 'Saving...' : 'Complete Sale'}
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Seller</h3>
                <p className="text-sm text-gray-500">This sale will be saved under your account</p>
              </div>
            </div>

            <div className="mt-4 rounded-2xl bg-gray-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Sold By</p>
              <p className="mt-1 font-semibold text-gray-900">
                {profile?.full_name || profile?.username || 'Current User'}
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}