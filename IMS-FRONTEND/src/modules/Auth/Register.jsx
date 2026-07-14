import { LockKeyhole, Mail, User } from 'lucide-react'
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

export default function Register() {
  const navigate = useNavigate()
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function handleChange(event) {
    const { name, value } = event.target
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'email' ? sanitizeEmailInput(value) : value,
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (!formData.name.trim() || !formData.email.trim() || !formData.password) {
      setError('Complete the required fields.')
      return
    }

    const emailError = getEmailError(formData.email, { required: true })
    if (emailError) {
      setError(emailError)
      return
    }

    if (formData.password.length < 8) {
      setError('Use at least 8 characters.')
      return
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    try {
      setLoading(true)
      const result = await apiRequest(API_ENDPOINTS.auth.register, {
        method: 'POST',
        body: {
          name: formData.name.trim(),
          email: sanitizeEmailInput(formData.email),
          password: formData.password,
          confirmPassword: formData.confirmPassword,
        },
      })

      if (!result.success) {
        setError(getAuthErrorMessage(result.error, 'We could not create the account. Try again.'))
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
          <span>Secure account setup</span>
        </div>

        <h1>Set up your workspace access.</h1>
        <p>Create an account for inventory, orders, and stock workflows.</p>

        <div className="features">
          <div>Fast onboarding</div>
          <div>Role-based access</div>
          <div>Secure sign-in</div>
        </div>
      </div>

      <div className="auth-right-panel">
        <div className="login-card">
          <span className="tag">Create account</span>
          <h2>Create account</h2>
          <p className="sub">Start using StockPilot IMS.</p>

          {error ? <div className="error-box">{error}</div> : null}

          <form onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor="register-name">Full name</label>
            <div className="input-box">
              <User size={16} />
              <input
                id="register-name"
                type="text"
                name="name"
                placeholder="Full name"
                value={formData.name}
                onChange={handleChange}
                autoComplete="name"
              />
            </div>

            <label className="sr-only" htmlFor="register-email">Email address</label>
            <div className="input-box">
              <Mail size={16} />
              <input
                id="register-email"
                {...emailInputProps}
                name="email"
                placeholder="Email address"
                value={formData.email}
                onChange={handleChange}
              />
            </div>

            <label className="sr-only" htmlFor="register-password">Password</label>
            <div className="input-box">
              <LockKeyhole size={16} />
              <input
                id="register-password"
                type="password"
                name="password"
                placeholder="Password"
                value={formData.password}
                onChange={handleChange}
                autoComplete="new-password"
              />
            </div>

            <label className="sr-only" htmlFor="register-confirm-password">Confirm password</label>
            <div className="input-box">
              <LockKeyhole size={16} />
              <input
                id="register-confirm-password"
                type="password"
                name="confirmPassword"
                placeholder="Confirm password"
                value={formData.confirmPassword}
                onChange={handleChange}
                autoComplete="new-password"
              />
            </div>

            <button type="submit" disabled={loading}>
              {loading ? 'Creating...' : 'Create account'}
            </button>
          </form>

          <div className="links">
            <span>Already have an account?</span>
            <Link to="/login">Sign in</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
