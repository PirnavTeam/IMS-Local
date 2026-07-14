import { DataTable } from '../../../components/erp'

export default function NotificationsTable({ alerts }) {
  const columns = [
    { key: 'date', label: 'Date', sortable: true },
    {
      key: 'title',
      label: 'Title',
      sortable: true,
      mobilePrimary: true,
      searchValue: (alert) => `${alert.title} ${alert.type} ${alert.source} ${alert.message}`,
    },
    { key: 'type', label: 'Type', sortable: true, mobileStatus: true },
    { key: 'source', label: 'Source', sortable: true },
    { key: 'message', label: 'Message', mobileDescription: true },
  ]

  return (
    <div className="card">
      <DataTable
        title="Alerts"
        rows={alerts}
        columns={columns}
        defaultPageSize={8}
        searchPlaceholder="Search alerts by title, type, source, or message..."
        emptyMessage="No alerts available."
      />
    </div>
  )
}
