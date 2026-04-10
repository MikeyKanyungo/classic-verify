import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import api from '../utils/api'
import toast from 'react-hot-toast'
import { format } from 'date-fns'

const STATUSES = ['All', 'Received', 'Processing', 'Ready', 'Collected', 'Cancelled']

const StatusBadge = ({ status }) => <span className={`status-${status.toLowerCase()}`}>{status}</span>

function UpdateStatusModal({ order, onClose, onUpdated }) {
  const [status, setStatus] = useState(order.status)
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(false)

  const handleUpdate = async () => {
    setLoading(true)
    try {
      const { data } = await api.patch(`/orders/${order.orderId}/status`, { status, note })
      toast.success(`Status updated to ${status}`)
      onUpdated(data.order)
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Update failed')
    } finally {
      setLoading(false)
    }
  }

  const options = ['Received', 'Processing', 'Ready', 'Cancelled'].filter(s => s !== order.status)

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="card p-6 w-full max-w-sm space-y-4 animate-slide-up" onClick={e => e.stopPropagation()}>
        <div className="font-medium text-slate-200">Update Order Status</div>
        <div className="text-sm text-slate-400 font-mono">{order.orderId}</div>
        <div>
          <label className="label">New Status</label>
          <select className="input" value={status} onChange={e => setStatus(e.target.value)}>
            {options.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Note (optional)</label>
          <input className="input" placeholder="Reason for update..." value={note} onChange={e => setNote(e.target.value)} />
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary flex-1" onClick={onClose}>Cancel</button>
          <button className="btn-primary flex-1" onClick={handleUpdate} disabled={loading}>
            {loading ? 'Updating…' : 'Update'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function OrdersPage() {
  const [orders, setOrders] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('All')
  const [page, setPage] = useState(1)
  const [editOrder, setEditOrder] = useState(null)

  const fetchOrders = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ page, limit: 25 })
      if (search) params.set('search', search)
      if (status !== 'All') params.set('status', status)
      const { data } = await api.get(`/orders?${params}`)
      setOrders(data.orders)
      setTotal(data.total)
    } catch (err) {
      toast.error('Failed to load orders')
    } finally {
      setLoading(false)
    }
  }, [search, status, page])

  useEffect(() => { fetchOrders() }, [fetchOrders])
  useEffect(() => { setPage(1) }, [search, status])

  return (
    <div className="space-y-5 animate-slide-up">
      {editOrder && (
        <UpdateStatusModal
          order={editOrder}
          onClose={() => setEditOrder(null)}
          onUpdated={(updated) => setOrders(ords => ords.map(o => o.orderId === updated.orderId ? updated : o))}
        />
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-white">Orders</h1>
          <p className="text-slate-400 text-sm">{total} order{total !== 1 ? 's' : ''} total</p>
        </div>
        <Link to="/orders/new" className="btn-primary">+ New Order</Link>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <input
          className="input flex-1 min-w-48"
          placeholder="Search by Order ID, phone, name…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <div className="flex gap-1.5 flex-wrap">
          {STATUSES.map(s => (
            <button
              key={s}
              onClick={() => setStatus(s)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                status === s ? 'bg-brand-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-7 h-7 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : orders.length === 0 ? (
          <div className="flex items-center justify-center h-48 text-slate-500">No orders found</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-800">
                    <th className="text-left px-4 py-3 text-slate-500 font-medium">Order ID</th>
                    <th className="text-left px-4 py-3 text-slate-500 font-medium">Customer</th>
                    <th className="text-left px-4 py-3 text-slate-500 font-medium hidden sm:table-cell">Items</th>
                    <th className="text-left px-4 py-3 text-slate-500 font-medium hidden md:table-cell">Ready Date</th>
                    <th className="text-left px-4 py-3 text-slate-500 font-medium">Status</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {orders.map(order => (
                    <tr key={order._id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3 font-mono text-slate-300">{order.orderId}</td>
                      <td className="px-4 py-3">
                        <div className="text-slate-200">{order.customerName || '—'}</div>
                        <div className="text-slate-500 text-xs font-mono">{order.customerPhone}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-400 hidden sm:table-cell">{order.itemCount}</td>
                      <td className="px-4 py-3 text-slate-400 hidden md:table-cell">
                        {order.expectedReadyDate ? format(new Date(order.expectedReadyDate), 'd MMM') : '—'}
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={order.status} /></td>
                      <td className="px-4 py-3">
                        {order.status !== 'Collected' && order.status !== 'Cancelled' && (
                          <button
                            onClick={() => setEditOrder(order)}
                            className="text-xs text-slate-500 hover:text-brand-400 transition-colors"
                          >
                            Update
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {total > 25 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-slate-800">
                <span className="text-slate-500 text-sm">Page {page}</span>
                <div className="flex gap-2">
                  <button className="btn-secondary text-sm py-1.5" onClick={() => setPage(p => p - 1)} disabled={page === 1}>← Prev</button>
                  <button className="btn-secondary text-sm py-1.5" onClick={() => setPage(p => p + 1)} disabled={orders.length < 25}>Next →</button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
