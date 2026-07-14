import { Bell, Plus } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'

export default function NotificationsHeader({ canCreate, onAdd, extraActions }) {
  return (
    <PageHeader
      icon={Bell}
      title="Notifications"
      description="Monitor operational alerts and system notifications."
      actions={
        canCreate || extraActions ? (
          <>
          {extraActions}
          {canCreate ? (
            <button className="button button-primary" onClick={onAdd}>
              <Plus size={16} />
              Add Alert
            </button>
          ) : null}
          </>
        ) : null
      }
    />
  )
}
