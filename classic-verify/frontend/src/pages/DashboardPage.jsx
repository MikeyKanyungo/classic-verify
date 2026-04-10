import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../utils/api'
import { format } from 'date-fns'

const StatusBadge = ({ status }) => (
  <span className={`status-${status.toLowerCase()}`}>{status}</span>
)

const StatCard = ({ label, value, sub, color = 'brand' }) => (
  <div className="card p-5">
    <div className={`text-3xl font-display font-bold text-${color}-400`}>{value}</div>
    <div className="text-slate-300 font-medium mt-1">{label}</div>
    {sub && <div className="text-slate-500 text-xs mt-0.5">{sub}</div>}
  </div>
)

export default function DashboardPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/admin/dashboard')
      .then(r => setData(r.data))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )

  const { stats, recentOrders } = data || {}

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-white">Dashboard</h1>
          <p className="text-slate-400 text-sm">{format(new Date(), 'EEEE, d MMMM yyyy')}</p>
        </div>
        <div className="flex gap-2">
          <Link to="/pickup" className="btn-primary">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            Pickup Desk
          </Link>
          <Link to="/orders/new" className="btn-secondary">
            + New Order
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        <StatCard label="Today's Orders" value={stats?.todayOrders ?? '-'} sub="dropped off today" color="blue" />
        <StatCard label="Ready for Pickup" value={stats?.readyOrders ?? '-'} sub="awaiting collection" color="brand" />
        <StatCard label="Collected Today" value={stats?.collectedToday ?? '-'} sub="successful pickups" color="brand" />
        <StatCard label="In Progress" value={stats?.pendingOrders ?? '-'} sub="received/processing" color="amber" />
        <StatCard label="Total Orders" value={stats?.totalOrders ?? '-'} sub="all time" color="slate" />
        <StatCard label="Customers" value={stats?.totalCustomers ?? '-'} sub="registered" color="slate" />
      </div>

      {/* Recent Orders */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <h2 className="font-medium text-slate-200">Today's Orders</h2>
          <Link to="/orders" className="text-sm text-brand-400 hover:text-brand-300 transition-colors">View all →</Link>
        </div>
        {recentOrders?.length === 0 ? (
          <div className="px-5 py-12 text-center text-slate-500">No orders today yet</div>
        ) : (
          <div className="divide-y divide-slate-800">
            {recentOrders?.map(order => (
              <div key={order._id} className="flex items-center justify-between px-5 py-3.5 hover:bg-slate-800/50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="font-mono text-sm text-slate-300">{order.orderId}</div>
                  <div className="text-slate-400 text-sm">{order.customerName || 'Unknown'}</div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-slate-500 text-xs">{order.itemCount} item{order.itemCount !== 1 ? 's' : ''}</div>
                  <StatusBadge status={order.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Link to="/pickup" className="card p-4 hover:border-brand-700 transition-colors group">
          <div className="text-brand-400 mb-2">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <div className="font-medium text-slate-200 group-hover:text-white transition-colors">Verify Pickup</div>
          <div className="text-slate-500 text-xs mt-0.5">Scan QR or enter Order ID</div>
        </Link>
        <Link to="/orders/new" className="card p-4 hover:border-brand-700 transition-colors group">
          <div className="text-brand-400 mb-2">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
          </div>
          <div className="font-medium text-slate-200 group-hover:text-white transition-colors">New Drop-Off</div>
          <div className="text-slate-500 text-xs mt-0.5">Register new order</div>
        </Link>
        <Link to="/customers" className="card p-4 hover:border-brand-700 transition-colors group">
          <div className="text-brand-400 mb-2">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <div className="font-medium text-slate-200 group-hover:text-white transition-colors">Customers</div>
          <div className="text-slate-500 text-xs mt-0.5">View & manage customers</div>
        </Link>
      </div>
    </div>
  )
}
