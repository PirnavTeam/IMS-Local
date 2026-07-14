import { Check, Download, Eye, FileText, Mail, Pencil, Printer, RefreshCw, Trash2 } from 'lucide-react'
import { ActionMenu, DataTable, FilterBar, StatusBadge } from '../../../../components/erp'
import { formatDate } from '../../../../utils/helpers'

// Status type helper mapping is now handled in rendering

export default function PurchaseIndentsTable({
  indents,
  products,
  canDelete,
  onDelete,
  onView,
  onRefresh,
  loading,
  selectedIndentIds = [],
  onSelectionChange,
  onBulkExport,
  onBulkPrint,
  onBulkMail,
  onBulkDelete,
  onClearSelection,
  onEdit,
  onMail,
  onPdf,
}) {
  const safeIndents = Array.isArray(indents) ? indents : []

  const columns = [
    {
      key: 'indentNumber',
      label: 'Indent Number',
      sortable: true,
      mobilePrimary: true,
      mobileLabel: 'Purchase Indent',
      className: 'purchases-page__col-po-number',
      tableWidth: 180,
      style: { width: 180, minWidth: 180 },
      headerStyle: { width: 180, minWidth: 180 },
      searchValue: (indent) =>
        `${indent?.indentNumber || ''} ${indent?.productName || ''} ${indent?.status || ''}`,
    },
    {
      key: 'productName',
      label: 'Product',
      sortable: true,
      tableWidth: 320,
      style: { width: 320, minWidth: 320 },
      headerStyle: { width: 320, minWidth: 320 },
      render: (indent) => {
        let text = ''
        console.log("ROW =", indent)
        if (indent?.items && indent.items.length > 0) {
          if (indent.items.length === 1) {
            text = indent.items?.[0]?.productName || "N/A" || 'Unknown Product'
          } else {
            text = `${indent.items?.[0]?.productName || "N/A" || 'Unknown Product'} (+${indent.items.length - 1} more)`
          }
        } else {
          text = indent?.productName || 'N/A'
        }
        return (
          <span style={{ whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: '1.4', display: 'inline-block' }}>
            {text}
          </span>
        )
      },
    },
    {
      key: 'availableStock',
      label: 'Available Stock',
      sortable: true,
      tableWidth: 140,
      style: { width: 140, minWidth: 140 },
      headerStyle: { width: 140, minWidth: 140 },
      render: (indent) => {
        const stock = indent.items?.[0]?.availableStock ?? 0
return stock || indent?.productId
       return indent?.items?.[0]?.availableStock ?? 0
      },
    },
    {
      key: 'priority',
      label: 'Priority',
      sortable: true,
      tableWidth: 120,
      style: { width: 120, minWidth: 120 },
      headerStyle: { width: 120, minWidth: 120 },
      render: (indent) => (
        <span className={`badge badge--priority-${String(indent?.priority || 'medium').toLowerCase()}`}>
          {indent?.priority || 'Medium'}
        </span>
      ),
    },
    {
      key: 'indentDate',
      label: 'Request Date',
      sortable: true,
      tableWidth: 140,
      style: { width: 140, minWidth: 140 },
      headerStyle: { width: 140, minWidth: 140 },
      render: (indent) => indent?.indentDate ? formatDate(indent.indentDate) : '',
    },
    {
      key: 'quantity',
      label: 'Quantity',
      sortable: true,
      tableWidth: 110,
      style: { width: 110, minWidth: 110 },
      headerStyle: { width: 110, minWidth: 110 },
      render: (indent) => indent?.totalQuantity ?? 0
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      mobileStatus: true,
      tableWidth: 120,
      style: { width: 120, minWidth: 120 },
      headerStyle: { width: 120, minWidth: 120 },
      render: (indent) => {
        const rawStatus = indent?.status || 'Pending'
        const normalized = rawStatus.toLowerCase()
        let badgeStatus = 'warning' // Pending, Ordered, etc. (Orange)
        if (normalized.includes('approved')) {
          badgeStatus = 'success' // Green
        } else if (normalized.includes('rejected')) {
          badgeStatus = 'failed' // Red
        }
        return (
          <StatusBadge status={badgeStatus}>
            {rawStatus}
          </StatusBadge>
        )
      },
    },
    {
      key: 'createdBy',
      label: 'Requested By',
      sortable: true,
      tableWidth: 140,
      style: { width: 140, minWidth: 140 },
      headerStyle: { width: 140, minWidth: 140 },
      render: (indent) => indent?.createdBy || 'Admin',
    },
  ]

  columns.push({
    key: 'actions',
    label: 'Actions',
    searchable: false,
    hideable: false,
    className: 'purchases-page__col-actions',
    tableWidth: 80,
    style: { width: 80, minWidth: 80, maxWidth: 80 },
    headerStyle: { width: 80, minWidth: 80, maxWidth: 80 },
    render: (indent) => (
      <ActionMenu
        iconOnly
        label={`Actions for ${indent?.indentNumber || indent?.indentId || ''}`}
        className="purchases-page__row-actions"
        actions={[
          {
            key: 'view',
            label: 'View Details',
            icon: Eye,
            onClick: () => onView?.(indent),
          },
          {
            key: 'edit',
            label: 'Edit',
            icon: Pencil,
            onClick: () => onEdit?.(indent),
          },
          {
            key: 'mail',
            label: 'Mail Copy',
            icon: Mail,
            onClick: () => onMail?.(indent),
          },
          {
            key: 'pdf',
            label: 'Download PDF',
            icon: FileText,
            onClick: () => onPdf?.(indent),
          },
          canDelete && {
            key: 'delete',
            label: 'Delete',
            icon: Trash2,
            tone: 'danger',
            onClick: () => onDelete(indent),
          },
        ].filter(Boolean)}
      />
    ),
  })

  const hasSelection = selectedIndentIds.length > 0

  const selectionToolbar = hasSelection ? (
    <FilterBar className="resource-center__product-style-selection-actions" ariaLabel="Selected purchase indents actions">
      <div className="resource-center__product-style-selection-summary" aria-live="polite">
        <Check size={15} />
        <strong>{selectedIndentIds.length} selected</strong>
      </div>
      <button
        type="button"
        className="button button-secondary resource-center__product-style-selection-button"
        onClick={onBulkExport}
      >
        <Download size={15} />
        Export
      </button>
      <button
        type="button"
        className="button button-secondary resource-center__product-style-selection-button"
        onClick={onBulkPrint}
      >
        <Printer size={15} />
        Print
      </button>
      <button
        type="button"
        className="button button-secondary resource-center__product-style-selection-button"
        onClick={onBulkMail}
      >
        <Mail size={15} />
        Mail
      </button>
      {canDelete ? (
        <button
          type="button"
          className="button button-secondary resource-center__product-style-selection-button resource-center__product-style-selection-button--danger"
          onClick={onBulkDelete}
        >
          <Trash2 size={15} />
          Delete
        </button>
      ) : null}
      <button
        type="button"
        className="button button-secondary resource-center__product-style-selection-button"
        onClick={onClearSelection}
      >
        Clear
      </button>
    </FilterBar>
  ) : (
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
  )

  return (
    <div className="card purchases-page__table-card">
      <DataTable
        className="purchases-page__table"
        rows={safeIndents}
        columns={columns}
        loading={loading}
        defaultPageSize={20}
        defaultSortKey="indentDate"
        defaultSortDirection="desc"
        splitToolbar
        toolbarContent={selectionToolbar}
        enableRowSelection={true}
        hideSelectionSummary={true}
        selectedRowKeys={selectedIndentIds}
        onSelectionChange={onSelectionChange}
        keyField="purchaseIndentId"
        showSearch={!hasSelection}
        showColumnControls={!hasSelection}
        columnStorageKey="ims.purchase-indents.visibleColumns.compact.v6"
        defaultVisibleColumnKeys={['indentNumber', 'productName', 'availableStock', 'priority', 'indentDate', 'quantity', 'status', 'createdBy', 'actions']}
        fitExplicitColumnsToContainer={false}
        searchPlaceholder="Search indents by number or status..."
        emptyMessage="No purchase indents found."
      />
    </div>
  )
}
