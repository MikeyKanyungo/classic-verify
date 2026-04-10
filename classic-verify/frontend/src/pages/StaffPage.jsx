import { useState, useEffect } from 'react'
import api from '../utils/api'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { useAuth } from '../context/AuthContext'

export default function StaffPage() {
  const { user } = useAuth()
  const [staff, setStaff] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ name: '', username: '', password: '', role: 'staff' })
  const [adding, setAdding] = useState(false)

  const fetch = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/admin/staff')
      setStaff(data.users)
    } catch { toast.error('Failed to load staff') }
    finally { setLoading(false) }
  }

  useEffect(() => { fetch() }, [])

  const handleAdd = async () => {
    if (!form.name || !form.username || !form.password) return toast.error('All fields required')
    setAdding(true)
    try {
      await api.post('/auth/register', form)
      toast.success('Staff account created!')
      setShowAdd(false)
      setForm({ name: '', username: '', password: '', role: 'staff' })
      fetch()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create account')
    } finally {
      setAdding(false)
    }
  }

  const toggleActive = async (s) => {
    try {
      const { data } = await api.patch(`/admin/staff/${s._id}`, { isActive: !s.isActive })
      setStaff(prev => prev.map(u => u._id === s._id ? data.user : u))
      toast.success(data.user.isActive ? 'Account activated' : 'Account deactivated')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Update failed')
    }
  }

  return (
    <div className="space-y-5 animate-slide-up">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-white">Staff</h1>
          <p className="text-slate-400 text-sm">Manage staff accounts</p>
        </div>
        <button className="btn-primary" onClick={() => setShowAdd(s => !s)}>
          {showAdd ? '✕ Cancel' : '+ Add Staff'}
        </button>
      </div>

      {showAdd && (
        <div className="card p-5 space-y-4 animate-slide-up">
          <div className="font-medium text-slate-200">New Staff Account</div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Full Name</label>
              <input className="input" placeholder="Jane Mwale" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div>
              <label className="label">Username</label>
              <input className="input" placeholder="jane.mwale" value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} />
            </div>
            <div>
              <label className="label">Password</label>
              <input className="input" type="password" placeholder="Min 6 chars" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} />
            </div>
            <div>
              <label className="label">Role</label>
              <select className="input" value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
                <option value="staff">Staff</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </div>
          <button className="btn-primary" onClick={handleAdd} disabled={adding}>
            {adding ? 'Creating…' : 'Create Account'}
          </button>
        </div>
      )}

      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-7 h-7 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="divide-y divide-slate-800">
            {staff.map(s => (
              <div key={s._id} className="flex items-center justify-between px-5 py-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-slate-800 border border-slate-700 rounded-full flex items-center justify-center text-slate-400 text-sm">
                    {s.name[0].toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-200">{s.name}</span>
                      <span className={`badge text-xs ${s.role === 'admin' ? 'bg-amber-900/40 text-amber-400 border-amber-800/50' : 'bg-slate-800 text-slate-500 border-slate-700'}`}>
                        {s.role}
                      </span>
                      {!s.isActive && <span className="badge bg-red-900/40 text-red-400 border-red-800/50 text-xs">Inactive</span>}
                    </div>
                    <div className="text-slate-500 text-xs">@{s.username} · Joined {format(new Date(s.createdAt), 'MMM yyyy')}</div>
                    {s.lastLogin && <div className="text-slate-600 text-xs">Last login: {format(new Date(s.lastLogin), 'd MMM yyyy')}</div>}
                  </div>
                </div>
                {s._id !== user?.id && (
                  <button
                    onClick={() => toggleActive(s)}
                    className={s.isActive ? 'btn-danger text-xs py-1.5 px-3' : 'btn-secondary text-xs py-1.5 px-3'}
                  >
                    {s.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
