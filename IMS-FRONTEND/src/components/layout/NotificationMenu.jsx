import { Bell } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import PortalDropdown from './PortalDropdown'

export default function NotificationMenu({ unreadCount = 0 }) {
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef(null)
  const buttonRef = useRef(null)

  useEffect(() => {
    function handleClick(event) {
      if (!menuRef.current?.contains(event.target)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  return (
    <div className="app-menu" ref={menuRef}>
      <button
        ref={buttonRef}
        type="button"
        className="app-icon-button"
        aria-label="Notifications"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((value) => !value)}
      >
        <Bell size={18} />
        {unreadCount > 0 ? <span className="app-icon-button__badge">{unreadCount}</span> : null}
      </button>

      {isOpen ? (
        <PortalDropdown anchorRef={buttonRef} className="app-dropdown--notifications" width={340}>
          <div className="app-dropdown__header">
            <strong>Notifications</strong>
            <span>{unreadCount} unread</span>
          </div>
          <div className="app-dropdown__empty">
            <Bell size={20} />
            <strong>No new notifications</strong>
            <p>Operational alerts and workflow updates will appear here.</p>
          </div>
        </PortalDropdown>
      ) : null}
    </div>
  )
}
