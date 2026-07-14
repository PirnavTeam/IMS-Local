import { AlertTriangle, Trash2 } from 'lucide-react'
import FormModal from '../../layouts/FormModal'
import './ERPComponents.css'

export default function ConfirmationDialog({
  title = 'Confirm Action',
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  isSubmitting = false,
  onConfirm,
  onCancel,
}) {
  const Icon = tone === 'danger' ? Trash2 : AlertTriangle

  return (
    <FormModal
      title={title}
      subtitle={message}
      icon={Icon}
      dialogClassName={`erp-confirmation-dialog erp-confirmation-dialog--${tone}`}
      onClose={onCancel}
    >
      <div className="erp-confirmation-dialog__actions">
        <button type="button" className="button button-secondary" onClick={onCancel} disabled={isSubmitting}>
          {cancelLabel}
        </button>
        <button
          type="button"
          className={tone === 'danger' ? 'button button-danger' : 'button button-primary'}
          onClick={onConfirm}
          disabled={isSubmitting}
        >
          {confirmLabel}
        </button>
      </div>
    </FormModal>
  )
}
