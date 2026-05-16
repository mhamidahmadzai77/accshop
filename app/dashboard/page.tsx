// app/dashboard/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { LucideIcon } from 'lucide-react';
import {
  Package,
  ShoppingCart,
  DollarSign,
  TrendingUp,
  Users,
  AlertCircle,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { Sale } from '../../types';

const formatAFN = (value: number) => `${Number(value || 0).toLocaleString()} ؋`;

const startOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);
const startOfNextMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth() + 1, 1);
const startOfPreviousMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth() - 1, 1);

const calcPercentChange = (current: number, previous: number) => {
  if (previous === 0) {
    if (current === 0) return { label: '0%', positive: true };
    return { label: 'New', positive: true };
  }

  const pct = ((current - previous) / Math.abs(previous)) * 100;
  return {
    label: `${pct >= 0 ? '+' : '-'}${Math.abs(pct).toFixed(1)}%`,
    positive: pct >= 0,
  };
};

export default function Dashboard() {
  const [stats, setStats] = useState({
    totalItems: 0,
    lowStockItems: 0,
    totalSales: 0,
    todaySales: 0,
    totalRevenue: 0,
    todayRevenue: 0,
    totalProfit: 0,
    todayProfit: 0,
    totalCategories: 0,
    currentMonthItems: 0,
    previousMonthItems: 0,
    currentMonthSales: 0,
    previousMonthSales: 0,
    currentMonthRevenue: 0,
    previousMonthRevenue: 0,
    currentMonthProfit: 0,
    previousMonthProfit: 0,
  });

  const [recentSales, setRecentSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const now = new Date();
      const currentMonthStart = startOfMonth(now);
      const nextMonthStart = startOfNextMonth(now);
      const previousMonthStart = startOfPreviousMonth(now);

      const { count: itemsCount } = await supabase
        .from('items')
        .select('*', { count: 'exact', head: true });

      const { data: lowStockData } = await supabase
        .from('items')
        .select('id')
        .lt('stock_quantity', 10);

      const { count: categoriesCount } = await supabase
        .from('categories')
        .select('*', { count: 'exact', head: true });

      const { data: salesData } = await supabase
        .from('sales')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5);

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const { data: todaySalesData } = await supabase
        .from('sales')
        .select('final_amount, total_profit')
        .gte('created_at', today.toISOString());

      const { data: allSalesData } = await supabase
        .from('sales')
        .select('final_amount, total_profit')
        .eq('status', 'completed');

      const { data: currentMonthSalesData } = await supabase
        .from('sales')
        .select('final_amount, total_profit, created_at')
        .gte('created_at', currentMonthStart.toISOString())
        .lt('created_at', nextMonthStart.toISOString());

      const { data: previousMonthSalesData } = await supabase
        .from('sales')
        .select('final_amount, total_profit, created_at')
        .gte('created_at', previousMonthStart.toISOString())
        .lt('created_at', currentMonthStart.toISOString());

      const { count: currentMonthItemsCount } = await supabase
        .from('items')
        .select('*', { count: 'exact', head: true })
        .gte('created_at', currentMonthStart.toISOString())
        .lt('created_at', nextMonthStart.toISOString());

      const { count: previousMonthItemsCount } = await supabase
        .from('items')
        .select('*', { count: 'exact', head: true })
        .gte('created_at', previousMonthStart.toISOString())
        .lt('created_at', currentMonthStart.toISOString());

      const totalRevenue =
        allSalesData?.reduce((sum, sale) => sum + (sale.final_amount || 0), 0) || 0;
      const totalProfit =
        allSalesData?.reduce((sum, sale) => sum + (sale.total_profit || 0), 0) || 0;
      const todayRevenue =
        todaySalesData?.reduce((sum, sale) => sum + (sale.final_amount || 0), 0) || 0;
      const todayProfit =
        todaySalesData?.reduce((sum, sale) => sum + (sale.total_profit || 0), 0) || 0;

      const currentMonthRevenue =
        currentMonthSalesData?.reduce((sum, sale) => sum + (sale.final_amount || 0), 0) || 0;
      const previousMonthRevenue =
        previousMonthSalesData?.reduce((sum, sale) => sum + (sale.final_amount || 0), 0) || 0;
      const currentMonthProfit =
        currentMonthSalesData?.reduce((sum, sale) => sum + (sale.total_profit || 0), 0) || 0;
      const previousMonthProfit =
        previousMonthSalesData?.reduce((sum, sale) => sum + (sale.total_profit || 0), 0) || 0;

      setStats({
        totalItems: itemsCount || 0,
        lowStockItems: lowStockData?.length || 0,
        totalSales: salesData?.length || 0,
        todaySales: todaySalesData?.length || 0,
        totalRevenue,
        todayRevenue,
        totalProfit,
        todayProfit,
        totalCategories: categoriesCount || 0,
        currentMonthItems: currentMonthItemsCount || 0,
        previousMonthItems: previousMonthItemsCount || 0,
        currentMonthSales: currentMonthSalesData?.length || 0,
        previousMonthSales: previousMonthSalesData?.length || 0,
        currentMonthRevenue,
        previousMonthRevenue,
        currentMonthProfit,
        previousMonthProfit,
      });

      if (salesData) {
        setRecentSales(salesData);
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const itemTrend = calcPercentChange(stats.currentMonthItems, stats.previousMonthItems);
  const salesTrend = calcPercentChange(stats.currentMonthSales, stats.previousMonthSales);
  const revenueTrend = calcPercentChange(stats.currentMonthRevenue, stats.previousMonthRevenue);
  const profitTrend = calcPercentChange(stats.currentMonthProfit, stats.previousMonthProfit);

  const statCards: Array<{
    name: string;
    value: string | number;
    icon?: LucideIcon;
    color: string;
    change: string;
    trend: 'up' | 'down';
    subtitle: string;
    showAfghanSign?: boolean;
  }> = [
    {
      name: 'Total Items',
      value: stats.totalItems,
      icon: Package,
      color: 'from-blue-500 to-cyan-500',
      change: itemTrend.label,
      trend: itemTrend.positive ? 'up' : 'down',
      subtitle: 'vs last month',
    },
    {
      name: 'Total Sales',
      value: stats.totalSales,
      icon: ShoppingCart,
      color: 'from-purple-500 to-pink-500',
      change: salesTrend.label,
      trend: salesTrend.positive ? 'up' : 'down',
      subtitle: 'vs last month',
    },
    {
      name: 'Total Revenue',
      value: formatAFN(stats.totalRevenue),
      color: 'from-green-500 to-emerald-500',
      change: revenueTrend.label,
      trend: revenueTrend.positive ? 'up' : 'down',
      subtitle: 'vs last month',
      showAfghanSign: true,
    },
    {
      name: 'Total Profit',
      value: formatAFN(stats.totalProfit),
      icon: TrendingUp,
      color: 'from-orange-500 to-red-500',
      change: profitTrend.label,
      trend: profitTrend.positive ? 'up' : 'down',
      subtitle: 'vs last month',
    },
  ];

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="mt-2 text-gray-600">Welcome back! Here&apos;s what&apos;s happening with your shop.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <div
            key={stat.name}
            className="relative overflow-hidden rounded-2xl border border-gray-100 bg-white p-6 shadow-sm transition-shadow hover:shadow-lg"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">{stat.name}</p>
                <p className="mt-2 text-3xl font-bold text-gray-900">{stat.value}</p>
                <div className="mt-2 flex items-center gap-1">
                  {stat.trend === 'up' ? (
                    <ArrowUpRight className="h-4 w-4 text-green-500" />
                  ) : (
                    <ArrowDownRight className="h-4 w-4 text-red-500" />
                  )}
                  <span className={`text-sm font-medium ${stat.trend === 'up' ? 'text-green-500' : 'text-red-500'}`}>
                    {stat.change}
                  </span>
                  <span className="text-sm text-gray-500">{stat.subtitle}</span>
                </div>
              </div>
              
              <div
                className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${stat.color}`}
              >
                {stat.showAfghanSign ? (
                  <span className="text-2xl w-14 font-bold text-white">&nbsp;&nbsp;&nbsp;&nbsp;؋</span>
                ) : stat.icon ? (
                  <stat.icon className="h-7 w-14 text-white" />
                ) : null}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-yellow-100">
              <AlertCircle className="h-6 w-6 text-yellow-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600">Low Stock Items</p>
              <p className="text-2xl font-bold text-gray-900">{stats.lowStockItems}</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-100">
              <Users className="h-6 w-6 text-indigo-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600">Today's Sales</p>
              <p className="text-2xl font-bold text-gray-900">{stats.todaySales}</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-pink-100">
              <Package className="h-6 w-6 text-pink-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600">Categories</p>
              <p className="text-2xl font-bold text-gray-900">{stats.totalCategories}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="border-b border-gray-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-900">Recent Sales</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                  Sale Number
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                  Customer
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                  Amount
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                  Profit
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                  Date
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {recentSales.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                    No sales yet
                  </td>
                </tr>
              ) : (
                recentSales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="font-semibold text-indigo-600">{sale.sale_number}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-gray-900">{sale.customer_name || 'N/A'}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="font-semibold text-gray-900">{formatAFN(sale.final_amount)}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="font-semibold text-green-600">{formatAFN(sale.total_profit)}</span>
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
                      {new Date(sale.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}