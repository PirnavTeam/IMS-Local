import { X } from 'lucide-react'
import { useEffect, useId } from 'react'
import { createPortal } from 'react-dom'
import './FormModal.css'

export default function FormModal({
  title,
  subtitle,
  icon: Icon,
  children,
  onClose,
  className = '',
  dialogClassName = '',
  bodyClassName = '',
}) {
  const titleId = useId()
  const subtitleId = useId()

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    const mainElements = document.querySelectorAll('.app-shell__main')
    const originalMainOverflows = Array.from(mainElements).map((el) => el.style.overflow)

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.body.style.overflow = 'hidden'
    mainElements.forEach((el) => {
      el.style.overflow = 'hidden'
    })

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      mainElements.forEach((el, index) => {
        el.style.overflow = originalMainOverflows[index] || ''
      })
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  return createPortal(
    <div
      className={`form-modal ${className}`.trim()}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      aria-describedby={subtitle ? subtitleId : undefined}
      onClick={onClose}
    >
      <div
        className={`form-modal__dialog ${dialogClassName}`.trim()}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="form-modal__header">
          <div className="form-modal__heading">
            {Icon ? (
              <span className="form-modal__icon" aria-hidden="true">
                <Icon size={18} />
              </span>
            ) : null}
            <div>
              {title ? <h2 className="form-modal__title" id={titleId}>{title}</h2> : null}
              {subtitle ? (
                <p className="form-modal__subtitle" id={subtitleId}>{subtitle}</p>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            className="form-modal__close"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className={`form-modal__body ${bodyClassName}`.trim()}>{children}</div>
      </div>
    </div>,
    document.body,
  )
}
