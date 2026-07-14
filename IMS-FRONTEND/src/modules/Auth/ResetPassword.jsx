import { LockKeyhole, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { apiRequest } from '../../api/apiClient'
import { API_ENDPOINTS } from '../../api/endpoints'
import { getAuthErrorMessage } from './authCopy'
import './Auth.css'

export default function ResetPassword() {
  const navigate = useNavigate()
  const location = useLocation()
  const email = location.state?.email || ''
  const [otp, setOtp] = useState(location.state?.otp || '')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (!email) {
      setError('Your reset session expired. Request a new code.')
      return
    }

    if (!otp || !password || !confirmPassword) {
      setError('Complete all fields.')
      return
    }

    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit code.')
      return
    }

    if (password.length < 8) {
      setError('Use at least 8 characters.')
      return
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    try {
      setLoading(true)
      const result = await apiRequest(API_ENDPOINTS.auth.resetPassword, {
        method: 'POST',
        body: {
          email,
          otp,
          newPassword: password,
        },
      })

      if (!result.success) {
        setError(getAuthErrorMessage(result.error, 'We could not update your password. Try again.'))
        return
      }

      navigate('/login', { replace: true })
    } catch {
      setError('Connection issue. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-wrapper">
      <div className="auth-left-panel">
        <div className="brand">
          <div className="logo">IMS</div>
          <h2>StockPilot IMS</h2>
          <span>Password reset</span>
        </div>

        <h1>Create a new password.</h1>
        <p>Choose a secure password to restore access.</p>

        <div className="features">
          <div>Code verification</div>
          <div>Secure reset</div>
          <div>Account protection</div>
        </div>
      </div>

      <div className="auth-right-panel">
        <div className="login-card">
          <span className="tag">Reset</span>
          <h2>New password</h2>
          <p className="sub">Enter your code and new password.</p>

          {error ? <div className="error-box">{error}</div> : null}

          <form onSubmit={handleSubmit} autoComplete="off">
            <label className="sr-only" htmlFor="reset-otp">Verification code</label>
            <div className="input-box">
              <ShieldCheck size={16} />
              <input
                id="reset-otp"
                type="text"
                placeholder="6-digit code"
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, ''))}
                inputMode="numeric"
                maxLength={6}
                autoComplete="one-time-code"
              />
            </div>

            <label className="sr-only" htmlFor="reset-password">New password</label>
            <div className="input-box">
              <LockKeyhole size={16} />
              <input
                id="reset-password"
                type="password"
                placeholder="New password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
              />
            </div>

            <label className="sr-only" htmlFor="reset-confirm-password">Confirm password</label>
            <div className="input-box">
              <LockKeyhole size={16} />
              <input
                id="reset-confirm-password"
                type="password"
                placeholder="Confirm password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
              />
            </div>

            <button type="submit" disabled={loading}>
              {loading ? 'Updating...' : 'Update password'}
            </button>
          </form>

          <div className="links">
            <Link to="/login">Back to login</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
