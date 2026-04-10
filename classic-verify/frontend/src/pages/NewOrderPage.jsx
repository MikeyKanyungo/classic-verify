import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../utils/api'
import toast from 'react-hot-toast'
import { format, addDays } from 'date-fns'

const STEP = { CUSTOMER: 'customer', ORDER: 'order', CONFIRM: 'confirm' }

function CustomerSearch({ onSelect }) {
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [found, setFound] = useState(null)
  const [notFound, setNotFound] = useState(false)
  const [creating, setCreating] = useState(false)
  const [loading, setLoading] = useState(false)
  const [secondaryPhones, setSecondaryPhones] = useState(['', ''])

  const lookup = async () => {
    if (!phone) return
    setLoading(true)
    setNotFound(false)
    setFound(null)
    try {
      const { data } = await api.get(`/customers/phone/${phone}`)
      setFound(data.customer)
    } catch (err) {
      if (err.response?.status === 404) setNotFound(true)
      else toast.error(err.response?.data?.error || 'Lookup failed')
    } finally {
      setLoading(false)
    }
  }

  const createCustomer = async () => {
    setLoading(true)
    try {
      const payload = {
        phone,
        name,
        secondaryPhones: secondaryPhones.filter(Boolean),
      }
      const { data } = await api.post('/customers', payload)
      onSelect(data.customer)
      toast.success('Customer registered!')
    } catch (err) {
      if (err.response?.status === 409) {
        onSelect(err.response.data.customer)
      } else {
        toast.error(err.response?.data?.error || 'Failed to register')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="label">Customer Phone Number *</label>
        <div className="flex gap-2">
          <input
            className="input flex-1"
            type="tel"
            placeholder="+260 97 123 4567 or 097..."
            value={phone}
            onChange={e => { setPhone(e.target.value); setFound(null); setNotFound(false) }}
            onKeyDown={e => e.key === 'Enter' && lookup()}
          />
          <button className="btn-primary px-5" onClick={lookup} disabled={loading || !phone}>
            {loading ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Look up'}
          </button>
        </div>
      </div>

      {found && (
        <div className="bg-brand-900/20 border border-brand-700/40 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-white">{found.name || 'Unnamed Customer'}</div>
              <div className="text-slate-400 text-sm font-mono">{found.phone}</div>
              {found.secondaryPhones?.length > 0 && (
                <div className="text-slate-500 text-xs mt-0.5">+{found.secondaryPhones.length} secondary number(s)</div>
              )}
            </div>
            <div className="text-xs text-slate-500">{found.totalOrders} order{found.totalOrders !== 1 ? 's' : ''}</div>
          </div>
          <button className="btn-primary w-full text-sm" onClick={() => onSelect(found)}>
            ✓ Use this customer
          </button>
        </div>
      )}

      {notFound && !creating && (
        <div className="bg-amber-900/20 border border-amber-700/40 rounded-xl p-4 space-y-3">
          <div className="text-amber-300 text-sm font-medium">Customer not found. Register them?</div>
          <div className="flex gap-2">
            <button className="btn-primary flex-1 text-sm" onClick={() => setCreating(true)}>
              Register New Customer
            </button>
          </div>
        </div>
      )}

      {notFound && creating && (
        <div className="card p-4 space-y-3 border-amber-800/30">
          <div className="text-slate-300 font-medium text-sm">New Customer Details</div>
          <div>
            <label className="label">Full Name (optional)</label>
            <input className="input" placeholder="e.g. Mwamba Chanda" value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div>
            <label className="label">Secondary Phone 1 (optional)</label>
            <input className="input" type="tel" placeholder="+260 ..." value={secondaryPhones[0]} onChange={e => setSecondaryPhones(p => [e.target.value, p[1]])} />
          </div>
          <div>
            <label className="label">Secondary Phone 2 (optional)</label>
            <input className="input" type="tel" placeholder="+260 ..." value={secondaryPhones[1]} onChange={e => setSecondaryPhones(p => [p[0], e.target.value])} />
          </div>
          <button className="btn-primary w-full text-sm" onClick={createCustomer} disabled={loading}>
            {loading ? 'Registering…' : 'Register & Continue'}
          </button>
        </div>
      )}
    </div>
  )
}

export default function NewOrderPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState(STEP.CUSTOMER)
  const [customer, setCustomer] = useState(null)
  const [form, setForm] = useState({
    items: '',
    itemCount: 1,
    notes: '',
    expectedReadyDate: format(addDays(new Date(), 3), 'yyyy-MM-dd'),
  })
  const [loading, setLoading] = useState(false)
  const [createdOrder, setCreatedOrder] = useState(null)

  const handleCustomerSelect = (c) => {
    setCustomer(c)
    setStep(STEP.ORDER)
  }

  const handleSubmit = async () => {
    setLoading(true)
    try {
      const { data } = await api.post('/orders', {
        customerId: customer._id,
        ...form,
        expectedReadyDate: new Date(form.expectedReadyDate).toISOString(),
      })
      setCreatedOrder(data.order)
      setStep(STEP.CONFIRM)
      toast.success('Order created & SMS sent!')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create order')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-lg mx-auto space-y-6 animate-slide-up">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="text-slate-400 hover:text-white transition-colors">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </button>
        <div>
          <h1 className="font-display text-2xl text-white">New Drop-Off</h1>
          <p className="text-slate-400 text-sm">Register a new laundry order</p>
        </div>
      </div>

      {/* Step 1: Customer */}
      {step === STEP.CUSTOMER && (
        <div className="card p-6 space-y-4">
          <div className="font-medium text-slate-200">Step 1 — Find Customer</div>
          <CustomerSearch onSelect={handleCustomerSelect} />
        </div>
      )}

      {/* Step 2: Order Details */}
      {step === STEP.ORDER && customer && (
        <div className="space-y-4 animate-slide-up">
          <div className="card p-4 flex items-center gap-3">
            <div className="w-9 h-9 bg-brand-900/50 border border-brand-700/50 rounded-full flex items-center justify-center text-brand-400 font-medium text-sm">
              {(customer.name || customer.phone)[0].toUpperCase()}
            </div>
            <div>
              <div className="font-medium text-white">{customer.name || 'Unnamed'}</div>
              <div className="text-slate-400 text-sm font-mono">{customer.phone}</div>
            </div>
            <button onClick={() => setStep(STEP.CUSTOMER)} className="ml-auto text-xs text-slate-500 hover:text-slate-300 transition-colors">Change</button>
          </div>

          <div className="card p-6 space-y-4">
            <div className="font-medium text-slate-200">Step 2 — Order Details</div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Item Count *</label>
                <input className="input" type="number" min="1" value={form.itemCount}
                  onChange={e => setForm(f => ({ ...f, itemCount: parseInt(e.target.value) || 1 }))} />
              </div>
              <div>
                <label className="label">Ready Date *</label>
                <input className="input" type="date" value={form.expectedReadyDate}
                  onChange={e => setForm(f => ({ ...f, expectedReadyDate: e.target.value }))} />
              </div>
            </div>

            <div>
              <label className="label">Items Description</label>
              <input className="input" placeholder="e.g. 2 shirts, 1 suit, 3 trousers" value={form.items}
                onChange={e => setForm(f => ({ ...f, items: e.target.value }))} />
            </div>

            <div>
              <label className="label">Notes (optional)</label>
              <textarea className="input resize-none" rows={2} placeholder="Special handling instructions..." value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>

            <button className="btn-primary w-full py-3 text-base" onClick={handleSubmit} disabled={loading}>
              {loading ? <><span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />Creating…</> : 'Create Order & Send SMS'}
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Confirmation */}
      {step === STEP.CONFIRM && createdOrder && (
        <div className="card p-8 text-center space-y-5 animate-slide-up">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-brand-900/50 border border-brand-700/50 rounded-full mx-auto">
            <svg className="w-8 h-8 text-brand-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <div>
            <h2 className="font-display text-2xl text-white">Order Created!</h2>
            <div className="font-mono text-brand-400 text-lg mt-1">{createdOrder.orderId}</div>
          </div>
          {createdOrder.qrCode && (
            <div className="flex justify-center">
              <img src={createdOrder.qrCode} alt="QR Code" className="w-40 h-40 rounded-xl border border-slate-700" />
            </div>
          )}
          <div className="bg-slate-800/60 rounded-xl p-4 text-sm text-slate-400 text-left space-y-1">
            <div className="flex justify-between"><span>Customer</span><span className="text-slate-300">{customer.name || customer.phone}</span></div>
            <div className="flex justify-between"><span>Items</span><span className="text-slate-300">{createdOrder.itemCount}</span></div>
            <div className="flex justify-between"><span>Ready by</span><span className="text-slate-300">{format(new Date(createdOrder.expectedReadyDate), 'd MMM yyyy')}</span></div>
            <div className="flex justify-between"><span>SMS sent</span><span className="text-brand-400">✓</span></div>
          </div>
          <div className="flex gap-2">
            <button className="btn-secondary flex-1" onClick={() => navigate('/orders')}>View Orders</button>
            <button className="btn-primary flex-1" onClick={() => { setStep(STEP.CUSTOMER); setCustomer(null); setCreatedOrder(null); }}>New Order</button>
          </div>
        </div>
      )}
    </div>
  )
}
