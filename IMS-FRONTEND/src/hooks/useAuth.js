import { createContext, createElement, useCallback, useContext, useEffect, useMemo } from 'react'
import { apiRequest, AUTH_TOKEN_KEY, AUTH_UNAUTHORIZED_EVENT } from '../api/apiClient'
import { API_ENDPOINTS } from '../api/endpoints'
import { canAccess } from '../utils/permissions'
import { useLocalStorage } from './useLocalStorage'
 
const AuthContext = createContext(null)
const AUTH_USER_KEY = 'ims-current-user'
 
export function AuthProvider({ children, roles = [], authActions = {} }) {
  const [user, setUser] = useLocalStorage(AUTH_USER_KEY, null)
 
  useEffect(() => {
  function handleUnauthorized() {
    // Clear authentication
    localStorage.removeItem(AUTH_TOKEN_KEY)
    localStorage.removeItem(AUTH_USER_KEY)
    sessionStorage.clear()
 
    setUser(null)
 
    // Prevent redirect loop
    if (window.location.pathname !== "/login") {
      window.location.replace("/login")
    }
  }
 
  window.addEventListener(
    AUTH_UNAUTHORIZED_EVENT,
    handleUnauthorized
  )
 
  return () => {
    window.removeEventListener(
      AUTH_UNAUTHORIZED_EVENT,
      handleUnauthorized
    )
  }
}, [setUser])
 
  const login = useCallback(async function login({ emailOrPhone, password }) {
    const result = await apiRequest(API_ENDPOINTS.auth.login, {
      method: 'POST',
      body: {
    emailOrPhone: emailOrPhone.trim(),
    password,
},
    })
 
    if (!result.success) {
      return {
        success: false,
        message: result.error || 'Check your email and password.',
      }
    }
 
    const data = result.data ?? {}
    const token = data?.token ?? data?.accessToken ?? ''
    const apiUser = data?.user ?? data ?? {}
    const userData = {
      id: apiUser.id ?? apiUser._id ?? null,
      name: apiUser.name ?? '',
      email: apiUser.email ?? emailOrPhone.trim(),
      role: apiUser.role ?? 'User',
    }
 
    if (!token) {
      return {
        success: false,
        message: 'We could not start your session. Please sign in again.',
      }
    }
 
    localStorage.setItem(AUTH_TOKEN_KEY, token)
    setUser(userData)
 
    return { success: true, user: userData, token }
  }, [setUser])
 
  const logout = useCallback(function logout() {
  localStorage.removeItem(AUTH_TOKEN_KEY)
  localStorage.removeItem(AUTH_USER_KEY)
  sessionStorage.clear()
 
  setUser(null)
 
  window.location.replace("/login")
}, [setUser])
 
  const hasPermission = useCallback(function hasPermission(moduleKey, action = 'view') {
    return canAccess(moduleKey, action, user?.role, roles)
  }, [roles, user?.role])
 
  const isAuthenticated = Boolean(user && localStorage.getItem(AUTH_TOKEN_KEY))
  const value = useMemo(
    () => ({
      user,
      roles,
      login,
      logout,
      hasPermission,
      isAuthenticated,
      ...authActions,
    }),
    [authActions, hasPermission, isAuthenticated, login, logout, roles, user],
  )
 
  return createElement(
    AuthContext.Provider,
    { value },
    children,
  )
}
 
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider.')
  return context
}
 