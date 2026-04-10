import { useState, useEffect, useRef } from 'react'
import api from '../utils/api'
import toast from 'react-hot-toast'

const STEP = { SCAN: 'scan', OTP: 'otp', SUCCESS: 'success' }

function QRScanner({ onScan }) {
  const ref = useRef(null)
  const scannerRef = useRef(null)
  const [cameraError, setCameraError] = useState(false)

  useEffect(() => {
    let scanner
    const startScanner = async () => {
      try {
        const { Html5Qrcode } = await import('html5-qrcode')
        scanner = new Html5Qrcode('qr-reader')
        scannerRef.current = scanner
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          (decodedText) => {
            try {
              const data = JSON.parse(decodedText)
              if (data.orderId) onScan(data.orderId, 'qr')
            } catch {
              // raw order ID
              if (decodedText.match(/^CC-\d{4}-\d{4}-\d{3}$/i)) onScan(decodedText, 'qr')
            }
          },
          () => {}
        )
      } catch {
        setCameraError(true)
      }
    }
    startScanner()
    return () => { if (scannerRef.current) scannerRef.current.stop().catch(() => {}) }
  }, [onScan])

  if (cameraError) return (
    <div className="flex items-center justify-center h-48 text-slate-500 text-sm">
      Camera unavailable — use manual entry below
    </div>
  )
  return <div id="qr-reader" className="w-full rounded-xl overflow-hidden" />
}

export default function PickupPage() {
  const [step, setStep] = useState(STEP.SCAN)
  const [orderId, setOrderId] = useState('')
  const [manualId, setManualId] = useState('')
  const [orderInfo, setOrderInfo] = useState(null)
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [showScanner, setShowScanner] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)

  useEffect(() => {
    if (resendCooldown > 0) {
      const t = setTimeout(() => setResendCooldown(c => c - 1), 1000)
      return () => clearTimeout(t)
    }
  }, [resendCooldown])

  const handleScan = async (scannedId, method = 'order-id') => {
    const id = (scannedId || manualId).toUpperCase().trim()
    if (!id) return toast.error('Please enter an Order ID')
    setLoading(true)
    setShowScanner(false)
    try {
      const { data } = await api.post('/pickup/scan', { orderId: id, method })
      setOrderId(id)
      setOrderInfo(data)
      setStep(STEP.OTP)
      toast.success(`OTP sent to ${data.maskedPhone}`)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Order not found')
    } finally {
      setLoading(false)
    }
  }

  const handleVerify = async () => {
    if (otp.length !== 6) return toast.error('Please enter the 6-digit OTP')
    setLoading(true)
    try {
      const { data } = await api.post('/pickup/verify', { orderId, otp })
      setResult(data)
      setStep(STEP.SUCCESS)
      toast.success('Collection verified! ✅')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Verification failed')
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    setLoading(true)
    try {
      await api.post('/pickup/resend-otp', { orderId })
      toast.success('New OTP sent!')
      setResendCooldown(60)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to resend')
    } finally {
      setLoading(false)
    }
  }

  const reset = () => {
    setStep(STEP.SCAN)
    setOrderId('')
    setManualId('')
    setOrderInfo(null)
    setOtp('')
    setResult(null)
    setShowScanner(false)
    setResendCooldown(0)
  }

  return (
    <div className="max-w-lg mx-auto space-y-6 animate-slide-up">
      <div>
        <h1 className="font-display text-2xl text-white">Pickup Desk</h1>
        <p className="text-slate-400 text-sm mt-1">Verify customer identity before releasing laundry</p>
      </div>

      {/* Progress steps */}
      <div className="flex items-center gap-2">
        {[['1', 'Scan', STEP.SCAN], ['2', 'OTP', STEP.OTP], ['3', 'Done', STEP.SUCCESS]].map(([num, label, s], i) => (
          <div key={s} className="flex items-center gap-2 flex-1">
            <div className={`flex items-center gap-1.5 ${step === s ? 'text-brand-300' : step === STEP.SUCCESS || (step === STEP.OTP && i === 0) ? 'text-slate-500' : 'text-slate-600'}`}>
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border ${
                step === s ? 'border-brand-500 bg-brand-900/50 text-brand-300' :
                (step === STEP.SUCCESS || (step === STEP.OTP && i === 0)) ? 'border-brand-700 bg-brand-900/20 text-brand-500' :
                'border-slate-700 text-slate-600'
              }`}>{num}</div>
              <span className="text-xs font-medium">{label}</span>
            </div>
            {i < 2 && <div className={`flex-1 h-px ${step !== STEP.SCAN && i === 0 ? 'bg-brand-700' : step === STEP.SUCCESS && i === 1 ? 'bg-brand-700' : 'bg-slate-800'}`} />}
          </div>
        ))}
      </div>

      {/* STEP 1: Scan */}
      {step === STEP.SCAN && (
        <div className="card p-6 space-y-5">
          <div className="text-center">
            <div className="text-slate-300 font-medium">Scan QR Code</div>
            <div className="text-slate-500 text-sm">or enter Order ID manually</div>
          </div>

          {showScanner ? (
            <div>
              <QRScanner onScan={(id) => handleScan(id, 'qr')} />
              <button onClick={() => setShowScanner(false)} className="btn-secondary w-full mt-3 text-sm">
                Cancel Camera
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowScanner(true)}
              className="w-full border-2 border-dashed border-slate-700 hover:border-brand-600 rounded-xl py-8 flex flex-col items-center gap-3 text-slate-400 hover:text-brand-400 transition-all"
            >
              <svg className="w-10 h-10" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 013.75 9.375v-4.5zM3.75 14.625c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5a1.125 1.125 0 01-1.125-1.125v-4.5zM13.5 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0113.5 9.375v-4.5z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 6.75h.75v.75h-.75v-.75zM6.75 16.5h.75v.75h-.75v-.75zM16.5 6.75h.75v.75h-.75v-.75zM13.5 13.5h.75v.75h-.75v-.75zM13.5 19.5h.75v.75h-.75v-.75zM19.5 13.5h.75v.75h-.75v-.75zM19.5 19.5h.75v.75h-.75v-.75zM16.5 16.5h.75v.75h-.75v-.75z" />
              </svg>
              <span className="text-sm font-medium">Tap to open camera</span>
            </button>
          )}

          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-slate-800" />
            <span className="text-slate-600 text-xs">or manual entry</span>
            <div className="flex-1 h-px bg-slate-800" />
          </div>

          <div className="flex gap-2">
            <input
              className="input flex-1 font-mono uppercase"
              placeholder="CC-2024-0115-001"
              value={manualId}
              onChange={e => setManualId(e.target.value.toUpperCase())}
              onKeyDown={e => e.key === 'Enter' && handleScan(manualId, 'order-id')}
            />
            <button
              className="btn-primary px-5"
              onClick={() => handleScan(manualId, 'order-id')}
              disabled={loading || !manualId}
            >
              {loading ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Go'}
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: OTP Verification */}
      {step === STEP.OTP && orderInfo && (
        <div className="card p-6 space-y-5 animate-slide-up">
          {/* Order summary */}
          <div className="bg-slate-800/60 rounded-xl p-4 space-y-2">
            <div className="flex justify-between items-start">
              <div>
                <div className="font-mono text-sm text-slate-400">{orderId}</div>
                <div className="font-medium text-white">{orderInfo.customerName || 'Customer'}</div>
              </div>
              <span className="status-ready">{orderInfo.status}</span>
            </div>
            <div className="text-slate-400 text-sm">{orderInfo.itemCount} item{orderInfo.itemCount !== 1 ? 's' : ''}{orderInfo.items ? ` — ${orderInfo.items}` : ''}</div>
          </div>

          <div className="text-center space-y-1">
            <div className="text-slate-300 font-medium">Enter OTP</div>
            <div className="text-slate-500 text-sm">
              A 6-digit code was sent to <span className="font-mono text-slate-400">{orderInfo.maskedPhone}</span>
            </div>
          </div>

          <input
            className="otp-input"
            type="tel"
            inputMode="numeric"
            maxLength={6}
            placeholder="——————"
            value={otp}
            onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
            onKeyDown={e => e.key === 'Enter' && otp.length === 6 && handleVerify()}
            autoFocus
          />

          <button
            className="btn-primary w-full py-3 text-base"
            onClick={handleVerify}
            disabled={loading || otp.length !== 6}
          >
            {loading ? <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : null}
            {loading ? 'Verifying…' : 'Confirm Collection'}
          </button>

          <div className="flex gap-2">
            <button onClick={reset} className="btn-secondary flex-1 text-sm">← Back</button>
            <button
              onClick={handleResend}
              className="btn-secondary flex-1 text-sm"
              disabled={loading || resendCooldown > 0}
            >
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Success */}
      {step === STEP.SUCCESS && result && (
        <div className="card p-8 text-center space-y-5 animate-slide-up">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-brand-900/50 border border-brand-700/50 rounded-full mx-auto">
            <svg className="w-8 h-8 text-brand-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <div>
            <h2 className="font-display text-2xl text-white">Collection Verified!</h2>
            <p className="text-slate-400 text-sm mt-1">Laundry released successfully</p>
          </div>
          <div className="bg-slate-800/60 rounded-xl p-4 space-y-1.5 text-left">
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Order</span>
              <span className="font-mono text-slate-300">{result.orderId}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Customer</span>
              <span className="text-slate-300">{result.customerName || '—'}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Staff</span>
              <span className="text-slate-300">{result.staffName}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Time</span>
              <span className="text-slate-300">{new Date(result.collectedAt).toLocaleTimeString()}</span>
            </div>
          </div>
          <button className="btn-primary w-full" onClick={reset}>
            Next Customer →
          </button>
        </div>
      )}
    </div>
  )
}
