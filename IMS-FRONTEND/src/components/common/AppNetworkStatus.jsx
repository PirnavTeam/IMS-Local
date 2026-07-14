import { useEffect, useState } from 'react'
import { CloudOff, RefreshCw, WifiOff } from 'lucide-react'
import './AppNetworkStatus.css'

export const IMS_API_STATUS_EVENT = 'ims:api-status'

export default function AppNetworkStatus() {
  const [isOffline, setIsOffline] = useState(() => typeof navigator !== 'undefined' ? !navigator.onLine : false)
  const [serverIssue, setServerIssue] = useState(null)

  useEffect(() => {
    function handleOnline() {
      setIsOffline(false)
      setServerIssue(null)
    }

    function handleOffline() {
      setIsOffline(true)
    }

    function handleApiStatus(event) {
      const detail = event.detail ?? {}

      if (detail.status === 'ok') {
        setServerIssue(null)
        return
      }

      if (detail.status === 'offline' || detail.status === 'timeout' || detail.status === 'server-error') {
        setServerIssue({
          status: detail.status,
          message: detail.message || 'We are having trouble reaching the server.',
        })
      }
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    window.addEventListener(IMS_API_STATUS_EVENT, handleApiStatus)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener(IMS_API_STATUS_EVENT, handleApiStatus)
    }
  }, [])

  const visible = isOffline || serverIssue

  if (!visible) {
    return null
  }

  const Icon = isOffline ? WifiOff : CloudOff
  const title = isOffline ? 'Offline mode' : 'Server connection issue'
  const message = isOffline
    ? 'You appear to be offline. Previously loaded data remains available, but new changes may not save.'
    : serverIssue.message

  return (
    <div className="app-network-status" role="status" aria-live="polite">
      <Icon size={16} />
      <div>
        <strong>{title}</strong>
        <span>{message}</span>
      </div>
      <button type="button" className="button button-secondary" onClick={() => window.location.reload()}>
        <RefreshCw size={14} />
        Reconnect
      </button>
    </div>
  )
}
