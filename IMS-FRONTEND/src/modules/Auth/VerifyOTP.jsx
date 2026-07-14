import { Mail, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import './Auth.css'

export default function VerifyOTP() {
  const navigate = useNavigate()
  const location = useLocation()
  const email = location.state?.email || ''
  const [otp, setOtp] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (!email) {
    return (
      <div className="auth-wrapper">
        <div className="auth-right-panel auth-right-panel--full">
          <div className="login-card">
            <h2>Reset session expired</h2>
            <p className="sub">Request a new code to continue.</p>
            <div className="error-box">No active reset session was found.</div>
            <div className="links">
              <Link to="/forgot-password">Request code</Link>
              <Link to="/login">Sign in</Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit code.')
      return
    }

    setLoading(true)
    window.setTimeout(() => {
      navigate('/reset-password', {
        replace: true,
        state: { email, otp },
      })
    }, 250)
  }

  return (
    <div className="auth-wrapper">
      <div className="auth-left-panel">
        <div className="brand">
          <div className="logo">IMS</div>
          <h2>StockPilot IMS</h2>
          <span>Verification</span>
        </div>

        <h1>Check your email.</h1>
        <p>Enter the code we sent to continue.</p>

        <div className="features">
          <div>One-time code</div>
          <div>Protected reset</div>
          <div>Secure access</div>
        </div>
      </div>

      <div className="auth-right-panel">
        <div className="login-card">
          <span className="tag">Verify</span>
          <h2>Enter code</h2>
          <p className="sub">Use the 6-digit code from your email.</p>

          {error ? <div className="error-box">{error}</div> : null}

          <form onSubmit={handleSubmit} autoComplete="off">
            <label className="sr-only" htmlFor="verify-email">Email address</label>
            <div className="input-box">
              <Mail size={16} />
              <input id="verify-email" value={email} readOnly />
            </div>

            <label className="sr-only" htmlFor="verify-otp">Verification code</label>
            <div className="input-box">
              <ShieldCheck size={16} />
              <input
                id="verify-otp"
                type="text"
                name="otp-code"
                placeholder="6-digit code"
                value={otp}
                autoComplete="one-time-code"
                inputMode="numeric"
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, ''))}
                maxLength={6}
              />
            </div>

            <button type="submit" disabled={loading}>
              {loading ? 'Verifying...' : 'Continue'}
            </button>
          </form>

          <div className="links">
            <Link to="/forgot-password">Back</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
