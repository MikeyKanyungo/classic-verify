import { useState, useEffect, useCallback } from 'react'
import api from '../utils/api'
import toast from 'react-hot-toast'
import { format } from 'date-fns'

function EditModal({ customer, onClose, onUpdated }) {
  const [form, setForm] = useState({
    name: customer.name || '',
    idNumber: customer.idNumber || '',
    secondaryPhones: [...(customer.secondaryPhones || []), '', ''].slice(0, 2),
    notes: customer.notes || '',
  })
  const [loading, setLoading] = useState(false)

  const handleSave = async () => {
    setLoading(true)
    try {
      const { data } = await api.patch(`/customers/${customer._id}`, {
        ...form,
        secondaryPhones: form.secondaryPhones.filter(Boolean),
      })
      toast.success('Customer updated!')
      onUpdated(data.customer)
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Update failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="card p-6 w-full max-w-sm space-y-4 animate-slide-up" onClick={e => e.stopPropagation()}>
        <div className="font-medium text-slate-200">Edit Customer</div>
        <div className="text-sm font-mono text-slate-400">{customer.phone}</div>
        <div>
          <label className="label">Full Name</label>
          <input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
        </div>
        <div>
          <label className="label">ID Number (optional)</label>
          <input className="input" value={form.idNumber} onChange={e => setForm(f => ({ ...f, idNumber: e.target.value }))} />
        </div>
        <div>
          <label className="label">Secondary Phone 1</label>
          <input className="input" type="tel" value={form.secondaryPhones[0]}
            onChange={e => setForm(f => ({ ...f, secondaryPhones: [e.target.value, f.secondaryPhones[1]] }))} />
        </div>
        <div>
          <label className="label">Secondary Phone 2</label>
          <input className="input" type="tel" value={form.secondaryPhones[1]}
            onChange={e => setForm(f => ({ ...f, secondaryPhones: [f.secondaryPhones[0], e.target.value] }))} />
        </div>
        <div>
          <label className="label">Notes</label>
          <textarea className="input resize-none" rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary flex-1" onClick={onClose}>Cancel</button>
          <button className="btn-primary flex-1" onClick={handleSave} disabled={loading}>
            {loading ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [editCustomer, setEditCustomer] = useState(null)

  const fetch = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ page, limit: 25 })
      if (search) params.set('search', search)
      const { data } = await api.get(`/customers?${params}`)
      setCustomers(data.customers)
      setTotal(data.total)
    } catch { toast.error('Failed to load customers') }
    finally { setLoading(false) }
  }, [search, page])

  useEffect(() => { fetch() }, [fetch])
  useEffect(() => { setPage(1) }, [search])

  return (
    <div className="space-y-5 animate-slide-up">
      {editCustomer && (
        <EditModal
          customer={editCustomer}
          onClose={() => setEditCustomer(null)}
          onUpdated={(updated) => setCustomers(cs => cs.map(c => c._id === updated._id ? updated : c))}
        />
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-white">Customers</h1>
          <p className="text-slate-400 text-sm">{total} registered</p>
        </div>
      </div>

      <input
        className="input"
        placeholder="Search by name or phone number…"
        value={search}
        onChange={e => setSearch(e.target.value)}
      />

      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-7 h-7 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : customers.length === 0 ? (
          <div className="flex items-center justify-center h-48 text-slate-500">No customers found</div>
        ) : (
          <div className="divide-y divide-slate-800">
            {customers.map(c => (
              <div key={c._id} className="flex items-center justify-between px-5 py-4 hover:bg-slate-800/40 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-slate-800 border border-slate-700 rounded-full flex items-center justify-center text-slate-400 text-sm font-medium flex-shrink-0">
                    {(c.name || c.phone)[0].toUpperCase()}
                  </div>
                  <div>
                    <div className="font-medium text-slate-200">{c.name || 'Unnamed'}</div>
                    <div className="text-slate-400 text-sm font-mono">{c.phone}</div>
                    {c.secondaryPhones?.length > 0 && (
                      <div className="text-slate-600 text-xs">+{c.secondaryPhones.length} alt number(s)</div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right hidden sm:block">
                    <div className="text-slate-400 text-sm">{c.totalOrders} orders</div>
                    <div className="text-slate-600 text-xs">since {format(new Date(c.createdAt), 'MMM yyyy')}</div>
                  </div>
                  <button onClick={() => setEditCustomer(c)} className="btn-secondary text-xs py-1.5 px-3">Edit</button>
                </div>
              </div>
            ))}
          </div>
        )}
        {total > 25 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-slate-800">
            <span className="text-slate-500 text-sm">Page {page}</span>
            <div className="flex gap-2">
              <button className="btn-secondary text-sm py-1.5" onClick={() => setPage(p => p - 1)} disabled={page === 1}>← Prev</button>
              <button className="btn-secondary text-sm py-1.5" onClick={() => setPage(p => p + 1)} disabled={customers.length < 25}>Next →</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
