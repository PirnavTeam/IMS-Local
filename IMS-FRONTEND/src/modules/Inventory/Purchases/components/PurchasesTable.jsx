import { Eye, RefreshCw, Trash2 } from 'lucide-react'
import { ActionMenu, DataTable, FilterBar, StatusBadge } from '../../../../components/erp'
import { formatCurrency, formatDate } from '../../../../utils/helpers'

function getStatusType(status) {
  const normalized = String(status || '').toLowerCase()

  if (normalized.includes('partial')) {
    return 'partial'
  }

  if (normalized.includes('received') || normalized.includes('complete')) {
    return 'received'
  }

  if (normalized.includes('cancel')) {
    return 'critical'
  }

  return 'ordered'
}

export default function PurchasesTable({
  purchases,
  canDelete,
  onDelete,
  onView,
  onRefresh,
  loading,
}) {
  const columns = [
    {
      key: 'poNumber',
      label: 'PO Number',
      sortable: true,
      mobilePrimary: true,
      mobileLabel: 'Purchase Order',
      className: 'purchases-page__col-po-number',
      tableWidth: 230,
      style: { width: 230, minWidth: 230 },
      headerStyle: { width: 230, minWidth: 230 },
      searchValue: (purchase) =>
        `${purchase.poNumber} ${purchase.supplier} ${purchase.status}`,
    },
    {
      key: 'supplier',
      label: 'Supplier',
      sortable: true,
    },
    {
      key: 'orderDate',
      label: 'Order Date',
      sortable: true,
      render: (purchase) => formatDate(purchase.orderDate),
    },
    {
      key: 'quantity',
      label: 'Quantity',
      sortable: true,
      render: (purchase) => purchase.quantity ?? purchase.totalQuantity ?? 0,
    },
    {
      key: 'totalAmount',
      label: 'Total',
      sortable: true,
      render: (purchase) => formatCurrency(purchase.totalAmount),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      mobileStatus: true,
      render: (purchase) => (
        <StatusBadge type={getStatusType(purchase.status)}>
          {purchase.status}
        </StatusBadge>
      ),
    },
  ]

  columns.push({
    key: 'actions',
    label: 'Actions',
    searchable: false,
    hideable: false,
    className: 'purchases-page__col-actions',
    tableWidth: 72,
    style: { width: 72, minWidth: 72, maxWidth: 72 },
    headerStyle: { width: 72, minWidth: 72, maxWidth: 72 },
    render: (purchase) => (
      <ActionMenu
        iconOnly
        label={`Actions for ${purchase.poNumber || purchase.poId}`}
        className="purchases-page__row-actions"
        actions={[
          {
            key: 'view',
            label: 'View Details',
            icon: Eye,
            onClick: () => onView?.(purchase),
          },
          canDelete && {
            key: 'delete',
            label: 'Delete',
            icon: Trash2,
            tone: 'danger',
            onClick: () => onDelete(purchase),
          },
        ]}
      />
    ),
  })

  return (
    <div className="card purchases-page__table-card">
      <DataTable
        className="purchases-page__table"
        rows={purchases}
        columns={columns}
        loading={loading}
        defaultPageSize={20}
        defaultSortKey="orderDate"
        defaultSortDirection="desc"
        splitToolbar
        toolbarContent={(
          <FilterBar className="purchases-page__table-actions">
            <button
              type="button"
              className="button button-secondary"
              onClick={onRefresh}
              disabled={loading}
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
          </FilterBar>
        )}
        columnStorageKey="ims.purchases.visibleColumns.compact.v2"
        defaultVisibleColumnKeys={['poNumber', 'supplier', 'orderDate', 'quantity', 'totalAmount', 'status', 'actions']}
        fitExplicitColumnsToContainer
        searchPlaceholder="Search purchase orders by supplier, PO number, or status..."
        emptyMessage="No purchase orders found."
      />
    </div>
  )
}
