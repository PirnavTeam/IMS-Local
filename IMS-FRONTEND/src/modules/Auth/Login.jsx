import { LockKeyhole, Mail, Phone } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import {
  emailInputProps,
  getEmailError,
  sanitizeEmailInput,
} from '../../validators/emailValidator'
import { getAuthErrorMessage } from './authCopy'
import './Auth.css'
 
export default function Login() {
  const navigate = useNavigate()
  const { login } = useAuth()
 
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
 
  function handleChange(event) {
    const { name, value } = event.target
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'email' ? (value.includes('@') ? sanitizeEmailInput(value) : value) : value,
    }))
  }
 
  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
 
    const identifier = formData.email.trim()
    const isPhone = /^[0-9+\s-()]+$/.test(identifier) && identifier.replace(/\D/g, '').length >= 7
 
    if (!identifier || !formData.password) {
      setError('Enter your email or phone number, and password.')
      return
    }
 
    if (!isPhone) {
      const emailError = getEmailError(identifier, { required: true })
      if (emailError) {
        setError(emailError)
        return
      }
    } else {
      const digitsOnly = identifier.replace(/\D/g, '')
      if (digitsOnly.length < 10) {
        setError('Please enter a valid 10-digit phone number.')
        return
      }
    }
 
    try {
      setLoading(true)
     const result = await login({
    emailOrPhone: identifier,
    password: formData.password,
})
 
      if (!result?.success) {
        setError(getAuthErrorMessage(result?.message, 'Check your credentials and password.'))
        return
      }
 
      navigate('/dashboard', { replace: true })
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
          <span>Inventory operations platform</span>
        </div>
 
        <h1>Run inventory with clarity.</h1>
        <p>Track stock, movements, and access from one secure workspace.</p>
 
        <div className="features">
          <div>Real-time stock tracking</div>
          <div>Secure access control</div>
          <div>Inventory insights</div>
        </div>
      </div>
 
      <div className="auth-right-panel">
        <div className="login-card">
          <span className="tag">Sign in</span>
          <h2>Welcome back</h2>
          <p className="sub">Sign in to StockPilot IMS.</p>
 
          {error ? <div className="error-box">{error}</div> : null}
 
          <form onSubmit={handleSubmit}>
            <div className="input-box">
              {/^[0-9+\s-()]+$/.test(formData.email) ? (
                <Phone size={16} />
              ) : (
                <Mail size={16} />
              )}
              <input
                type="text"
                name="email"
                placeholder="Email or Phone Number"
                value={formData.email}
                onChange={handleChange}
                autoComplete="username"
                required
              />
            </div>
 
            <div className="input-box">
              <LockKeyhole size={16} />
              <input
                type="password"
                name="password"
                placeholder="Password"
                value={formData.password}
                onChange={handleChange}
              />
            </div>
 
            <div className="links">
              <Link to="/forgot-password">Forgot password?</Link>
              <Link to="/register">Create account</Link>
            </div>
 
            <button type="submit" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}