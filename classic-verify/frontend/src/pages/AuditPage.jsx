import { useState, useEffect } from 'react'
import api from '../utils/api'
import { format } from 'date-fns'

export default function AuditPage() {
  const [orders, setOrders] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)

  const fetch = async () => {
    setLoading(true)
    try {
      const { data } = await api.get(`/admin/audit?page=${page}&limit=50`)
      setOrders(data.orders)
      setTotal(data.total)
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  useEffect(() => { fetch() }, [page])

  return (
    <div className="space-y-5 animate-slide-up">
      <div>
        <h1 className="font-display text-2xl text-white">Audit Trail</h1>
        <p className="text-slate-400 text-sm">{total} completed collections</p>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-7 h-7 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : orders.length === 0 ? (
          <div className="flex items-center justify-center h-48 text-slate-500">No collections recorded yet</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-800">
                    {['Order ID','Customer','Phone','Collected At','Method','Staff'].map(h => (
                      <th key={h} className="text-left px-4 py-3 text-slate-500 font-medium whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {orders.map(order => (
                    <tr key={order._id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3 font-mono text-slate-300 whitespace-nowrap">{order.orderId}</td>
                      <td className="px-4 py-3 text-slate-300">{order.customerName || '—'}</td>
                      <td className="px-4 py-3 font-mono text-slate-400 whitespace-nowrap">{order.customerPhone}</td>
                      <td className="px-4 py-3 text-slate-400 whitespace-nowrap">
                        {order.collectedAt ? format(new Date(order.collectedAt), 'd MMM yyyy HH:mm') : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`badge ${
                          order.pickup?.method === 'qr' ? 'bg-brand-900/50 text-brand-300 border border-brand-800/50' :
                          order.pickup?.method === 'whatsapp-bot' ? 'bg-purple-900/50 text-purple-300 border border-purple-800/50' :
                          'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}>
                          {order.pickup?.method || 'manual'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-400">{order.pickup?.staffName || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {total > 50 && (
              <div className="flex items-center justify-between px-5 py-3 border-t border-slate-800">
                <span className="text-slate-500 text-sm">Page {page} of {Math.ceil(total / 50)}</span>
                <div className="flex gap-2">
                  <button className="btn-secondary text-sm py-1.5" onClick={() => setPage(p => p - 1)} disabled={page === 1}>← Prev</button>
                  <button className="btn-secondary text-sm py-1.5" onClick={() => setPage(p => p + 1)} disabled={orders.length < 50}>Next →</button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
