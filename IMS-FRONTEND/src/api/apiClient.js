const DEFAULT_TIMEOUT_MS = 30000
const DEFAULT_BASE_URL = '/api'
const BASE_URL = (import.meta.env.VITE_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '')
const NGROK_SKIP_BROWSER_WARNING_HEADER = 'ngrok-skip-browser-warning'
 
export const AUTH_TOKEN_KEY = 'ims-auth-token'
export const AUTH_UNAUTHORIZED_EVENT = 'ims:auth:unauthorized'
export const IMS_API_STATUS_EVENT = 'ims:api-status'
export const IMS_DATA_MUTATION_EVENT = 'ims:data-mutation'
 
function notifyApiStatus(detail) {
  if (typeof window === 'undefined') {
    return
  }
 
  window.dispatchEvent(new CustomEvent(IMS_API_STATUS_EVENT, { detail }))
}
 
function notifyDataMutation(detail) {
  if (typeof window === 'undefined') {
    return
  }
 
  window.dispatchEvent(new CustomEvent(IMS_DATA_MUTATION_EVENT, { detail }))
}
 
function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
 
function readProp(value, ...keys) {
  if (!isRecord(value)) {
    return undefined
  }
 
  return keys.reduce((result, key) => (
    result === undefined ? value[key] : result
  ), undefined)
}
 
function isApiEnvelope(payload) {
  return isRecord(payload) && (
    'success' in payload ||
    'Success' in payload ||
    'data' in payload ||
    'Data' in payload ||
    'message' in payload ||
    'Message' in payload
  )
}
 
export function getAuthToken() {
  const rawToken = localStorage.getItem(AUTH_TOKEN_KEY)
 
  if (!rawToken) {
    return ''
  }
 
  try {
    const parsedToken = JSON.parse(rawToken)
    return typeof parsedToken === 'string' ? parsedToken : rawToken
  } catch {
    return rawToken
  }
}
 
export function buildApiHeaders(headers = {}, options = {}) {
  const token = getAuthToken()
  const {
    accept = 'application/json',
    includeContentType = false,
    contentType = 'application/json',
  } = options
  const requestHeaders = {
    Accept: accept,
    'X-Requested-With': 'XMLHttpRequest',
    [NGROK_SKIP_BROWSER_WARNING_HEADER]: 'true',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  }
 
  if (includeContentType && !requestHeaders['Content-Type']) {
    requestHeaders['Content-Type'] = contentType
  }
 
  return requestHeaders
}
 
export function buildUrl(endpoint, query) {
  if (!endpoint || typeof endpoint !== 'string') {
    throw new Error('API endpoint must be a non-empty string.')
  }
 
  if (/^https?:\/\//i.test(endpoint)) {
    const absoluteUrl = new URL(endpoint)
 
    if (query && isRecord(query)) {
      Object.entries(query).forEach(([key, value]) => {
        if (value === undefined || value === null || value === '') {
          return
        }
 
        absoluteUrl.searchParams.set(key, String(value))
      })
    }
 
    return absoluteUrl.href
  }
 
  const basePath = `${BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`
  const url = new URL(basePath, window.location.origin)
 
  if (query && isRecord(query)) {
    Object.entries(query).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') {
        return
      }
 
      url.searchParams.set(key, String(value))
    })
  }
 
  return /^https?:\/\//i.test(BASE_URL)
    ? url.href
    : url.pathname + url.search + url.hash
}
 
export function resolveApiAssetUrl(value) {
  let rawValue = String(value ?? '').trim().replace(/\\/g, '/')
 
  if (!rawValue) {
    return ''
  }
 
  if (/^(blob:|data:|https?:\/\/)/i.test(rawValue)) {
    return rawValue
  }
 
  if (!rawValue.startsWith('/')) {
    rawValue = '/' + rawValue
  }
 
  if (/^https?:\/\//i.test(BASE_URL)) {
    try {
      return new URL(rawValue, new URL(BASE_URL).origin).href
    } catch {
      return rawValue
    }
  }
 
  return rawValue
}
 
async function parseResponse(response) {
  const contentType = response.headers.get('content-type') || ''
 
  if (response.status === 204) {
    return null
  }
 
  if (contentType.includes('application/json')) {
    return response.json()
  }
 
  const text = await response.text()
  return text || null
}
 
function getErrorMessage(payload, fallback) {
  if (!payload) {
    return fallback
  }
 
  if (typeof payload === 'string') {
    return payload
  }
 
  const errors = readProp(payload, 'errors', 'Errors')
 
  if (errors && typeof errors === 'object') {
    const firstError = Object.values(errors)
      .flat()
      .find(Boolean)
 
    if (firstError) {
      return firstError
    }
  }
 
  return (
    readProp(payload, 'message', 'Message') ||
    readProp(payload, 'innerError', 'InnerError') ||
    readProp(payload, 'error', 'Error') ||
    readProp(payload, 'fullError', 'FullError') ||
    readProp(payload, 'title', 'Title') ||
    fallback
  )
}
 
function getStatusErrorMessage(status, payload) {
  const fallbackByStatus = {
    400: 'The request could not be completed. Review the form and try again.',
    401: 'Your session has expired. Please sign in again.',
    403: 'You do not have access to complete this action.',
    404: 'We could not find that record.',
    409: 'This record conflicts with existing data.',
    500: 'We are having trouble loading data right now.',
  }
 
  const message = getErrorMessage(payload, fallbackByStatus[status] || 'The request could not be completed. Please try again.')
 
  return sanitizeApiError(message, status)
}
 
export function sanitizeApiError(message, status = 0) {
  const rawMessage = String(message || '').trim()
 
  if (!rawMessage) {
    return status >= 500 || status === 0
      ? 'Unable to connect to the server.'
      : 'The request could not be completed. Please try again.'
  }
 
  if (/vite_api_base_url|backend server|ims api|failed to fetch|networkerror|load failed/i.test(rawMessage)) {
    return 'Unable to connect to the server.'
  }
 
  if (/timeout|aborted/i.test(rawMessage)) {
    return 'The server is taking longer than expected. Please try again.'
  }
 
  if (/stack trace|exception|system\.|microsoft\.|sql|database|unknown column|unknown table|mysql|syntax near|nullable object|object reference/i.test(rawMessage)) {
    return 'We are having trouble completing this request right now.'
  }
 
  if (/request failed with status/i.test(rawMessage)) {
    return 'The request could not be completed. Please try again.'
  }
 
  return rawMessage
}
 
function normalizeEnvelope(payload) {
  if (!isApiEnvelope(payload)) {
    return null
  }
 
  const success = readProp(payload, 'success', 'Success')
 
  return {
    success: typeof success === 'boolean' ? success : true,
    data: readProp(payload, 'data', 'Data') ?? null,
    message: readProp(payload, 'message', 'Message') ?? null,
    errors: readProp(payload, 'errors', 'Errors') ?? null,
    traceId: readProp(payload, 'traceId', 'TraceId') ?? null,
  }
}
 
export function getResponseData(response, fallback = null) {
  const data = response?.data
  return data?.data ?? data?.items ?? data?.results ?? data ?? fallback
}
 
export function getResponseList(response, key) {
  const data = getResponseData(response)
 
  if (Array.isArray(data)) {
    return data
  }
 
  if (key && Array.isArray(data?.[key])) {
    return data[key]
  }
 
  if (Array.isArray(data?.items)) {
    return data.items
  }
 
  if (Array.isArray(data?.results)) {
    return data.results
  }
 
  return []
}
 
export async function apiRequest(endpoint, options = {}) {
  const {
    body,
    headers = {},
    query,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal,
    ...restOptions
  } = options
  const isFormData = body instanceof FormData
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs)
 
  if (signal) {
    if (signal.aborted) {
      controller.abort()
    } else {
      signal.addEventListener('abort', () => controller.abort(), { once: true })
    }
  }
 
  try {
    const requestHeaders = buildApiHeaders(headers, {
      includeContentType: body !== undefined && !isFormData,
    })
 
    const url = buildUrl(endpoint, query)
    const response = await fetch(url, {
      ...restOptions,
      signal: controller.signal,
      headers: requestHeaders,
      body: body === undefined || isFormData ? body : JSON.stringify(body),
    })
 
    const payload = await parseResponse(response)
    const envelope = normalizeEnvelope(payload)
 
    if (!response.ok) {
      console.error('[API] Request failed', {
        endpoint,
        url,
        method: String(restOptions.method || 'GET').toUpperCase(),
        status: response.status,
        hasAuthorizationHeader: Boolean(requestHeaders.Authorization),
        payload,
      })
 
      if (response.status === 401) {
        window.dispatchEvent(
          new CustomEvent(AUTH_UNAUTHORIZED_EVENT, {
            detail: { status: response.status },
          }),
        )
      }
 
      if (response.status >= 500) {
        notifyApiStatus({
          status: 'server-error',
          message: 'We are having trouble loading data right now.',
        })
      }
 
      return {
        success: false,
        data: null,
        message: envelope?.message ?? null,
        error: getStatusErrorMessage(response.status, payload),
        errors: envelope?.errors ?? null,
        traceId: envelope?.traceId ?? null,
        status: response.status,
        url,
      }
    }
 
    notifyApiStatus({ status: 'ok' })
 
    if (envelope?.success === false) {
      return {
        success: false,
        data: null,
        message: envelope.message,
        error: sanitizeApiError(getErrorMessage(payload, 'The request could not be completed. Please try again.'), response.status),
        errors: envelope.errors,
        traceId: envelope.traceId,
        status: response.status,
        url,
      }
    }
 
    const method = String(restOptions.method || 'GET').toUpperCase()
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      notifyDataMutation({ method, endpoint, url })
    }
 
    return {
      success: true,
      data: envelope ? envelope.data : payload,
      message: envelope?.message ?? null,
      error: null,
      errors: null,
      traceId: envelope?.traceId ?? null,
      status: response.status,
      url,
    }
  } catch (error) {
    const isAbort = error instanceof DOMException && error.name === 'AbortError'
    const isNetworkFailure =
      error instanceof TypeError &&
      /failed to fetch|networkerror|load failed/i.test(error.message)
 
    notifyApiStatus({
      status: isAbort ? 'timeout' : isNetworkFailure ? 'offline' : 'server-error',
      message: isAbort
        ? 'The server is taking longer than expected. Please try again.'
        : 'Unable to connect to the server.',
    })
 
    return {
      success: false,
      data: null,
      error: isAbort
        ? 'The server is taking longer than expected. Please try again.'
        : isNetworkFailure
          ? 'Unable to connect to the server.'
          : error instanceof Error
            ? sanitizeApiError(error.message)
            : 'Network request failed. Please try again.',
      message: null,
      errors: null,
      traceId: null,
      status: 0,
      url: '',
    }
  } finally {
    window.clearTimeout(timeoutId)
  }
}
 
export default apiRequest