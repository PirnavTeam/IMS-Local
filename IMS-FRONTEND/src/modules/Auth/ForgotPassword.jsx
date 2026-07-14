import { Mail } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiRequest } from '../../api/apiClient'
import { API_ENDPOINTS } from '../../api/endpoints'
import {
  emailInputProps,
  getEmailError,
  sanitizeEmailInput,
} from '../../validators/emailValidator'
import { getAuthErrorMessage } from './authCopy'
import './Auth.css'

export default function ForgotPassword() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (!email.trim()) {
      setError('Enter your work email.')
      return
    }

    const emailError = getEmailError(email, { required: true })
    if (emailError) {
      setError(emailError)
      return
    }

    try {
      setLoading(true)
      const result = await apiRequest(API_ENDPOINTS.auth.forgotPassword, {
        method: 'POST',
        body: { email: sanitizeEmailInput(email) },
      })

      if (!result.success) {
        setError(getAuthErrorMessage(result.error, 'We could not send a code. Try again.'))
        return
      }

      setSuccess(result.message || 'If the email is registered, a reset code is on its way.')
      window.setTimeout(() => {
        navigate('/verify-otp', {
          state: { email: sanitizeEmailInput(email) },
        })
      }, 900)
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
          <span>Account recovery</span>
        </div>

        <h1>Recover access securely.</h1>
        <p>We will send a verification code to your registered email.</p>

        <div className="features">
          <div>Email verification</div>
          <div>Protected reset</div>
          <div>Quick recovery</div>
        </div>
      </div>

      <div className="auth-right-panel">
        <div className="login-card">
          <span className="tag">Reset</span>
          <h2>Reset password</h2>
          <p className="sub">Enter your email to receive a code.</p>

          {error ? <div className="error-box">{error}</div> : null}
          {success ? <div className="success-box">{success}</div> : null}

          <form onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor="forgot-email">Email address</label>
            <div className="input-box">
              <Mail size={16} />
              <input
                id="forgot-email"
                {...emailInputProps}
                placeholder="Work email"
                value={email}
                onChange={(event) => setEmail(sanitizeEmailInput(event.target.value))}
              />
            </div>

            <button type="submit" disabled={loading}>
              {loading ? 'Sending...' : 'Send code'}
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
