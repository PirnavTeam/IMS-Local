import {
  Archive,
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  Eye,
  FileSpreadsheet,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { ActionButtons, ActionMenu, DataTable, ExportMenu, FilterBar, StatusBadge } from '../../../components/erp'
import { formatCurrency, formatDate } from '../../../utils/helpers'
import {
  formatCategory,
  formatEmpty,
  formatLastPurchase,
  formatNullableCurrency,
  formatStatus,
  formatTaxValue,
  getStatusBadgeType,
} from '../supplierFormatters'

const MOBILE_PAGE_SIZES = [8, 10, 15, 25]
const SUPPLIER_COLUMN_WIDTHS = {
  name: 250,
  category: 170,
  tax: 150,
  totalPurchaseAmount: 124,
  outstandingPayable: 124,
  lastPurchaseDate: 170,
  status: 96,
  actions: 72,
}

function withSupplierColumnWidth(column) {
  const width = SUPPLIER_COLUMN_WIDTHS[column.key]

  if (!width) {
    return column
  }

  const widthStyle = {
    width: `${width}px`,
    minWidth: `${width}px`,
    maxWidth: `${width}px`,
  }

  return {
    ...column,
    tableWidth: width,
    style: {
      ...(column.style || {}),
      ...widthStyle,
    },
    headerStyle: {
      ...(column.headerStyle || column.style || {}),
      ...widthStyle,
    },
  }
}

function escapeCsvValue(value) {
  const text = String(value ?? '')

  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }

  return text
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function exportSuppliersCsv(suppliers) {
  const headers = [
    'Supplier',
    'Code',
    'Status',
    'Category',
    'GST',
    'PAN',
    'Purchases',
    'Outstanding',
    'Last Purchase',
  ]
  const rows = suppliers.map((supplier) => [
    supplier.name,
    supplier.supplierCode,
    formatStatus(supplier.isDeleted ? 'archived' : supplier.status),
    formatCategory(supplier.category),
    supplier.gstNumber,
    supplier.panNumber,
    supplier.totalPurchaseAmount ?? '',
    supplier.outstandingPayable ?? '',
    supplier.lastPurchaseDate ?? '',
  ])
  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCsvValue).join(','))
    .join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'SupplierMaster.csv'
  link.click()
  URL.revokeObjectURL(url)
}

function printSuppliers(suppliers) {
  const rows = suppliers.map((supplier) => `
    <tr>
      <td><strong>${escapeHtml(supplier.name)}</strong><span>${escapeHtml(formatEmpty(supplier.supplierCode))}</span></td>
      <td>${escapeHtml(formatStatus(supplier.isDeleted ? 'archived' : supplier.status))}</td>
      <td>${escapeHtml(formatCategory(supplier.category))}</td>
      <td><span>${escapeHtml(formatTaxValue(supplier.gstNumber, 'GST'))}</span><span>${escapeHtml(formatTaxValue(supplier.panNumber, 'PAN'))}</span></td>
      <td>${escapeHtml(formatNullableCurrency(formatCurrency, supplier.totalPurchaseAmount))}</td>
      <td>${escapeHtml(formatNullableCurrency(formatCurrency, supplier.outstandingPayable))}</td>
      <td>${escapeHtml(formatLastPurchase(supplier.lastPurchaseDate, formatDate))}</td>
    </tr>
  `).join('')
  const printWindow = window.open('', '_blank')

  if (!printWindow) {
    return
  }

  printWindow.document.write(`<!doctype html><html><head><title>Suppliers</title><style>
    body { margin: 28px; color: #111827; font: 13px Arial, sans-serif; }
    h1 { margin: 0 0 16px; font-size: 20px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 8px 10px; border: 1px solid #dbe4f0; text-align: left; vertical-align: top; }
    th { background: #f8fafc; color: #475569; font-size: 12px; }
    td span { display: block; color: #64748b; margin-top: 2px; }
  </style></head><body>
    <h1>Suppliers</h1>
    <table>
      <thead><tr><th>Supplier</th><th>Status</th><th>Category</th><th>GST / PAN</th><th>Purchases</th><th>Outstanding</th><th>Last Purchase</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </body></html>`)
  printWindow.document.close()
  printWindow.focus()
  printWindow.print()
}

function getSupplierInitials(supplier) {
  const value = String(supplier?.name || supplier?.companyName || 'Supplier').trim()
  const words = value.split(/\s+/).filter(Boolean)

  if (words.length === 0) {
    return 'S'
  }

  return words.slice(0, 2).map((word) => word.charAt(0).toUpperCase()).join('')
}

function SupplierStatusBadge({ status, archived = false }) {
  const displayStatus = archived ? 'archived' : status
  return <StatusBadge type={getStatusBadgeType(displayStatus)}>{formatStatus(displayStatus)}</StatusBadge>
}

function CategoryBadge({ category }) {
  return (
    <span className={`supplier-category-badge ${category ? '' : 'is-empty'}`.trim()}>
      {formatCategory(category)}
    </span>
  )
}

function SuppliersTableSkeleton({ columns }) {
  return (
    <div className="table-component supplier-table-skeleton" role="status" aria-live="polite" aria-label="Loading suppliers">
      <div className="table-container">
        <table className="table table-component__table" aria-hidden="true">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key || column.label} scope="col" className={column.headerClassName || column.className || ''}>
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 8 }).map((_, rowIndex) => (
              <tr key={rowIndex}>
                {columns.map((column, columnIndex) => (
                  <td key={column.key || column.label} className={column.className || ''}>
                    <span className={`supplier-skeleton-cell supplier-skeleton-cell--${column.key || columnIndex}`} />
                    {column.key === 'name' || column.key === 'tax' ? (
                      <span className="supplier-skeleton-cell supplier-skeleton-cell--secondary" />
                    ) : null}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function SupplierMobileListSkeleton() {
  return (
    <div className="supplier-mobile-list supplier-mobile-list--skeleton" role="status" aria-live="polite" aria-label="Loading suppliers">
      {Array.from({ length: 5 }).map((_, index) => (
        <div className="supplier-mobile-card" key={index}>
          <span className="supplier-skeleton-cell supplier-skeleton-cell--name" />
          <span className="supplier-skeleton-cell supplier-skeleton-cell--secondary" />
          <span className="supplier-skeleton-cell supplier-skeleton-cell--status" />
        </div>
      ))}
    </div>
  )
}

export default function SuppliersTable({
  suppliers,
  filters = { search: '', status: '', category: '' },
  statusOptions = [],
  categoryOptions = [],
  canEdit,
  canDelete,
  canCreate,
  onFilterChange,
  onCreate,
  onView,
  onEdit,
  onDelete,
  onBulkArchive,
  onRestore,
  onPayments,
  loading = false,
  loadingSupplierId = '',
  archivedSupplierIds = [],
  emptyMessage = 'No suppliers available.',
}) {
  const [selectedSupplierIds, setSelectedSupplierIds] = useState([])
  const [mobilePage, setMobilePage] = useState(1)
  const [mobilePageSize, setMobilePageSize] = useState(8)
  const totalMobilePages = Math.max(1, Math.ceil(suppliers.length / mobilePageSize))
  const safeMobilePage = Math.min(mobilePage, totalMobilePages)
  const mobileStartIndex = suppliers.length === 0 ? 0 : (safeMobilePage - 1) * mobilePageSize
  const mobileEndIndex = Math.min(mobileStartIndex + mobilePageSize, suppliers.length)
  const mobilePageSuppliers = useMemo(
    () => suppliers.slice(mobileStartIndex, mobileEndIndex),
    [mobileEndIndex, mobileStartIndex, suppliers],
  )
  const selectedSuppliers = useMemo(() => {
    const selectedIdSet = new Set(selectedSupplierIds.map(String))
    return suppliers.filter((supplier) => selectedIdSet.has(String(supplier.id || supplier.supplierId || '')))
  }, [selectedSupplierIds, suppliers])
  const hasSelectedSuppliers = selectedSuppliers.length > 0

  function clearSelection() {
    setSelectedSupplierIds([])
  }

  function handleBulkArchive() {
    if (!canDelete || selectedSuppliers.length === 0) {
      return
    }

    onBulkArchive?.(selectedSuppliers, clearSelection)
  }

  useEffect(() => {
    setMobilePage(1)
  }, [suppliers, mobilePageSize])

  useEffect(() => {
    if (mobilePage > totalMobilePages) {
      setMobilePage(totalMobilePages)
    }
  }, [mobilePage, totalMobilePages])

  const columns = [
    {
      key: 'name',
      label: 'Supplier',
      sortable: true,
      mobilePrimary: true,
      mobileLabel: 'Supplier',
      className: 'supplier-col-name',
      searchValue: (supplier) =>
        `${supplier.name} ${supplier.supplierCode} ${supplier.companyName} ${supplier.contact} ${supplier.email} ${supplier.phone} ${supplier.category} ${supplier.gstNumber} ${supplier.panNumber}`,
      render: (supplier) => (
        <div className="suppliers-page__identity-cell">
          <span className="suppliers-page__identity-avatar" aria-hidden="true">
            {getSupplierInitials(supplier)}
          </span>
          <div className="suppliers-page__table-stack">
            <strong title={supplier.name}>{supplier.name}</strong>
            <span>{formatEmpty(supplier.supplierCode)}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      sortable: true,
      className: 'supplier-col-category',
      render: (supplier) => <CategoryBadge category={supplier.category} />,
    },
    {
      key: 'tax',
      label: 'GST / PAN',
      sortable: false,
      className: 'supplier-col-tax',
      render: (supplier) => (
        <div className="suppliers-page__table-stack supplier-tax-stack">
          <span className={supplier.gstNumber ? '' : 'is-empty'}>{formatTaxValue(supplier.gstNumber, 'GST')}</span>
          <span className={supplier.panNumber ? '' : 'is-empty'}>{formatTaxValue(supplier.panNumber, 'PAN')}</span>
        </div>
      ),
    },
    {
      key: 'totalPurchaseAmount',
      label: 'Purchases',
      sortable: true,
      className: 'is-numeric supplier-col-money',
      render: (supplier) => formatNullableCurrency(formatCurrency, supplier.totalPurchaseAmount),
    },
    {
      key: 'outstandingPayable',
      label: 'Outstanding',
      sortable: true,
      className: 'is-numeric supplier-col-money',
      render: (supplier) => formatNullableCurrency(formatCurrency, supplier.outstandingPayable),
    },
    {
      key: 'lastPurchaseDate',
      label: 'Last Purchase',
      sortable: true,
      className: 'supplier-col-date',
      render: (supplier) => formatLastPurchase(supplier.lastPurchaseDate, formatDate),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      mobileStatus: true,
      className: 'supplier-col-status',
      render: (supplier) => <SupplierStatusBadge status={supplier.status} archived={supplier.isDeleted} />,
    },
  ]

  columns.push({
    key: 'actions',
    label: 'Actions',
    className: 'supplier-actions-column',
    searchable: false,
    render: (supplier) => renderSupplierActions(supplier),
  })
  const sizedColumns = columns.map(withSupplierColumnWidth)

  function renderSupplierActions(supplier, compact = false) {
    if (!compact) {
      if (supplier.isDeleted) {
        return (
          <ActionMenu
            iconOnly
            label={`Actions for ${supplier.name || 'supplier'}`}
            actions={[
              {
                key: 'view',
                label: 'View',
                icon: Eye,
                onClick: () => onView(supplier),
              },
              {
                key: 'restore',
                label: 'Restore',
                icon: RotateCcw,
                onClick: () => onRestore?.(supplier),
              },
            ]}
          />
        )
      }

      return (
        <ActionMenu
          iconOnly
          label={`Actions for ${supplier.name || 'supplier'}`}
          actions={[
            {
              key: 'view',
              label: 'View',
              icon: Eye,
              onClick: () => onView(supplier),
            },
            canEdit ? {
              key: 'edit',
              label: String(loadingSupplierId) === String(supplier.id) ? 'Loading...' : 'Edit',
              icon: Pencil,
              disabled: String(loadingSupplierId) === String(supplier.id),
              onClick: () => onEdit(supplier),
            } : null,
            {
              key: 'payments',
              label: 'Payments',
              icon: CreditCard,
              onClick: () => onPayments(supplier),
            },
            canDelete ? {
              key: 'archive',
              label: 'Archive',
              icon: Archive,
              variant: 'danger',
              onClick: () => onDelete(supplier),
            } : null,
          ]}
        />
      )
    }

    return (
      <ActionButtons className={`table-actions table-actions--nowrap supplier-table-actions ${compact ? 'supplier-table-actions--mobile' : ''}`.trim()}>
        <button className="button button-secondary" onClick={(event) => { event.stopPropagation(); onView(supplier) }} title="View supplier" aria-label={`View ${supplier.name || 'supplier'}`}>
          <Eye size={15} />
          <span>View</span>
        </button>
        {canEdit ? (
          <button
            className="button"
            onClick={(event) => { event.stopPropagation(); onEdit(supplier) }}
            title="Edit supplier"
            aria-label={`Edit ${supplier.name || 'supplier'}`}
            disabled={String(loadingSupplierId) === String(supplier.id)}
          >
            <Pencil size={15} />
            <span>{String(loadingSupplierId) === String(supplier.id) ? 'Loading...' : 'Edit'}</span>
          </button>
        ) : null}
        <button className="button" onClick={(event) => { event.stopPropagation(); onPayments(supplier) }} title="View payments" aria-label={`View payments for ${supplier.name || 'supplier'}`}>
          <CreditCard size={15} />
          <span>Payments</span>
        </button>
        {supplier.isDeleted ? (
          <button className="button" onClick={(event) => { event.stopPropagation(); onRestore?.(supplier) }} title={`Restore ${supplier.name || 'supplier'}`} aria-label={`Restore ${supplier.name || 'supplier'}`}>
            <RotateCcw size={15} />
            <span>Restore</span>
          </button>
        ) : canDelete ? (
          <button className="button button-danger supplier-archive-button" onClick={(event) => { event.stopPropagation(); onDelete(supplier) }} title={`Archive ${supplier.name || 'supplier'}`} aria-label={`Archive ${supplier.name || 'supplier'}`}>
            <Archive size={15} />
            <span>Archive</span>
          </button>
        ) : null}
      </ActionButtons>
    )
  }

  function renderMobileList() {
    if (loading && suppliers.length === 0) {
      return <SupplierMobileListSkeleton />
    }

    if (suppliers.length === 0) {
      return (
        <div className="supplier-mobile-empty" role="status">
          {emptyMessage}
        </div>
      )
    }

    return (
      <div className="supplier-mobile-registry">
        <div className="supplier-mobile-list" aria-label="Suppliers">
          {mobilePageSuppliers.map((supplier) => (
            <article
              className={`supplier-mobile-card ${archivedSupplierIds.includes(String(supplier.id)) ? 'supplier-row--archiving' : ''}`.trim()}
              key={supplier.id || supplier.supplierCode || supplier.name}
            >
              <header className="supplier-mobile-card__header">
                <div className="supplier-mobile-card__identity">
                  <span className="supplier-mobile-card__avatar" aria-hidden="true">
                    {getSupplierInitials(supplier)}
                  </span>
                  <span className="supplier-mobile-card__copy">
                    <strong title={supplier.name}>{formatEmpty(supplier.name)}</strong>
                    <span title={supplier.companyName || supplier.supplierCode}>
                      {formatEmpty(supplier.supplierCode)}
                      {supplier.companyName ? ` / ${supplier.companyName}` : ''}
                    </span>
                  </span>
                </div>
                <SupplierStatusBadge status={supplier.status} archived={supplier.isDeleted} />
              </header>

              <div className="supplier-mobile-card__classification">
                <CategoryBadge category={supplier.category} />
                <span title={formatTaxValue(supplier.gstNumber, 'GST')}>GST {formatTaxValue(supplier.gstNumber, 'GST')}</span>
                <span title={formatTaxValue(supplier.panNumber, 'PAN')}>PAN {formatTaxValue(supplier.panNumber, 'PAN')}</span>
              </div>

              <dl className="supplier-mobile-card__meta supplier-mobile-card__meta--operations">
                <div className="supplier-mobile-card__metric">
                  <dt>Purchased</dt>
                  <dd>{formatNullableCurrency(formatCurrency, supplier.totalPurchaseAmount)}</dd>
                </div>
                <div className="supplier-mobile-card__metric supplier-mobile-card__metric--payable">
                  <dt>Payable</dt>
                  <dd>{formatNullableCurrency(formatCurrency, supplier.outstandingPayable)}</dd>
                </div>
                <div>
                  <dt>Last</dt>
                  <dd>{formatLastPurchase(supplier.lastPurchaseDate, formatDate)}</dd>
                </div>
              </dl>

              <div className="supplier-mobile-card__actions">
                {renderSupplierActions(supplier, true)}
              </div>
            </article>
          ))}
        </div>

        <div className="supplier-mobile-pagination table-component__pagination" aria-label="Supplier pagination">
          <div className="table-component__pagination-metrics">
            <label className="table-component__rows-control">
              <span>Rows</span>
              <select
                value={mobilePageSize}
                onChange={(event) => setMobilePageSize(Number(event.target.value))}
              >
                {MOBILE_PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </label>
            <span className="table-component__status">
              {mobileStartIndex + 1}-{mobileEndIndex} of {suppliers.length}
            </span>
          </div>
          <div className="table-component__page-controls">
            <button type="button" className="button button-secondary" onClick={() => setMobilePage((page) => Math.max(1, page - 1))} disabled={safeMobilePage <= 1}>
              <ChevronLeft size={16} />
              Prev
            </button>
            <span className="table-component__page-indicator">{safeMobilePage}/{totalMobilePages}</span>
            <button type="button" className="button button-secondary" onClick={() => setMobilePage((page) => Math.min(totalMobilePages, page + 1))} disabled={safeMobilePage >= totalMobilePages}>
              Next
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
    )
  }

  const filterContent = (
    <FilterBar className="suppliers-table__filters" ariaLabel="Supplier table filters">
      <label className="suppliers-table__search" aria-label="Search suppliers">
        <Search size={17} />
        <input
          value={filters.search}
          onChange={(event) => onFilterChange?.('search', event.target.value)}
          placeholder="Search Suppliers..."
        />
      </label>
      <select
        value={filters.status}
        onChange={(event) => onFilterChange?.('status', event.target.value)}
        aria-label="Filter supplier status"
      >
        {statusOptions.map((option) => (
          <option key={option.value || 'all-statuses'} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <select
        value={filters.category}
        onChange={(event) => onFilterChange?.('category', event.target.value)}
        aria-label="Filter supplier category"
      >
        {categoryOptions.map((option) => (
          <option key={option.value || 'all-categories'} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FilterBar>
  )

  const selectedToolbarContent = hasSelectedSuppliers ? (
    <FilterBar className="suppliers-table__selection-actions" ariaLabel="Selected supplier actions">
      <div className="suppliers-selection-summary" aria-live="polite">
        <Check size={15} />
        <strong>{selectedSuppliers.length} selected</strong>
      </div>
      <button
        type="button"
        className="button button-secondary suppliers-table__selection-button"
        onClick={() => exportSuppliersCsv(selectedSuppliers)}
      >
        <Download size={15} />
        Export
      </button>
      <button
        type="button"
        className="button button-secondary suppliers-table__selection-button"
        onClick={() => printSuppliers(selectedSuppliers)}
      >
        <Printer size={15} />
        Print
      </button>
      {canDelete ? (
        <button
          type="button"
          className="button button-secondary suppliers-table__selection-button suppliers-table__selection-button--danger"
          onClick={handleBulkArchive}
        >
          <Archive size={15} />
          Archive
        </button>
      ) : null}
      <button
        type="button"
        className="button button-secondary suppliers-table__selection-button"
        onClick={clearSelection}
      >
        Clear
      </button>
    </FilterBar>
  ) : null

  const toolbarContent = (
    <FilterBar className="suppliers-table__toolbar-actions" ariaLabel="Supplier table actions">
      {!hasSelectedSuppliers ? (
        <ExportMenu
          actions={[
            {
              key: 'csv',
              label: 'CSV',
              icon: FileSpreadsheet,
              onClick: () => exportSuppliersCsv(suppliers),
            },
          ]}
          disabled={suppliers.length === 0}
        />
      ) : null}
      {canCreate ? (
        <button type="button" className="button button-primary suppliers-table__add-button" onClick={onCreate}>
          <Plus size={15} />
          Add Supplier
        </button>
      ) : null}
    </FilterBar>
  )

  return (
    <div className="supplier-table-card">
      <div className="supplier-table-desktop">
        {loading && suppliers.length === 0 ? (
          <SuppliersTableSkeleton columns={columns} />
        ) : (
          <DataTable
            className="suppliers-data-table--compact"
            rows={suppliers}
            columns={sizedColumns}
            loading={false}
            showSearch={false}
            splitToolbar
            filterContent={hasSelectedSuppliers ? selectedToolbarContent : filterContent}
            toolbarContent={toolbarContent}
            emptyMessage={emptyMessage}
            defaultPageSize={20}
            rowClassName={(supplier) => archivedSupplierIds.includes(String(supplier.id)) ? 'supplier-row--archiving' : ''}
            enableRowSelection
            selectedRowKeys={selectedSupplierIds}
            onSelectionChange={setSelectedSupplierIds}
            keyField="id"
          />
        )}
      </div>
      {renderMobileList()}
    </div>
  )
}
