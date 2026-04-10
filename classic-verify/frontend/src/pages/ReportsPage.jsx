import { useState, useEffect } from 'react'
import api from '../utils/api'
import { format, subDays } from 'date-fns'

export default function ReportsPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [from, setFrom] = useState(format(subDays(new Date(), 30), 'yyyy-MM-dd'))
  const [to, setTo] = useState(format(new Date(), 'yyyy-MM-dd'))

  const fetch = async () => {
    setLoading(true)
    try {
      const { data: d } = await api.get(`/admin/reports?from=${from}&to=${to}`)
      setData(d)
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  useEffect(() => { fetch() }, [from, to])

  const maxVal = data ? Math.max(...data.dailySummary.map(d => d.created), 1) : 1

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="font-display text-2xl text-white">Reports</h1>
        <p className="text-slate-400 text-sm">Order analytics and performance</p>
      </div>

      {/* Date filters */}
      <div className="flex gap-3 flex-wrap items-end">
        <div>
          <label className="label">From</label>
          <input className="input w-40" type="date" value={from} onChange={e => setFrom(e.target.value)} />
        </div>
        <div>
          <label className="label">To</label>
          <input className="input w-40" type="date" value={to} onChange={e => setTo(e.target.value)} />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-7 h-7 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : data && (
        <>
          {/* Totals */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              ['Total', data.totals.total, 'slate'],
              ['Collected', data.totals.collected, 'brand'],
              ['Ready', data.totals.ready, 'brand'],
              ['Pending', data.totals.pending, 'amber'],
              ['Cancelled', data.totals.cancelled, 'red'],
            ].map(([label, val, color]) => (
              <div key={label} className="card p-4 text-center">
                <div className={`text-2xl font-display font-bold text-${color}-400`}>{val}</div>
                <div className="text-slate-400 text-sm mt-0.5">{label}</div>
              </div>
            ))}
          </div>

          {/* Bar chart */}
          <div className="card p-5">
            <div className="font-medium text-slate-200 mb-4">Daily Orders</div>
            {data.dailySummary.length === 0 ? (
              <div className="text-slate-500 text-sm text-center py-8">No data for this period</div>
            ) : (
              <div className="flex items-end gap-1.5 h-40 overflow-x-auto pb-2">
                {data.dailySummary.map(day => (
                  <div key={day.date} className="flex flex-col items-center gap-1 flex-1 min-w-[28px] group">
                    <div className="relative w-full flex flex-col justify-end" style={{ height: '120px' }}>
                      <div
                        className="w-full bg-brand-600 rounded-t group-hover:bg-brand-500 transition-colors"
                        style={{ height: `${Math.max((day.created / maxVal) * 100, 4)}%` }}
                        title={`${day.date}: ${day.created} orders`}
                      />
                    </div>
                    <div className="text-slate-600 text-xs rotate-45 origin-left whitespace-nowrap">
                      {format(new Date(day.date), 'd/M')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Table */}
          <div className="card overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-800 font-medium text-slate-200">Daily Breakdown</div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-800">
                    {['Date','Created','Collected','Ready','Pending'].map(h => (
                      <th key={h} className="text-left px-4 py-3 text-slate-500 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {[...data.dailySummary].reverse().map(day => (
                    <tr key={day.date} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3 text-slate-300">{format(new Date(day.date), 'd MMM yyyy')}</td>
                      <td className="px-4 py-3 text-slate-400">{day.created}</td>
                      <td className="px-4 py-3 text-brand-400">{day.collected}</td>
                      <td className="px-4 py-3 text-brand-500">{day.ready}</td>
                      <td className="px-4 py-3 text-amber-400">{day.pending}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
