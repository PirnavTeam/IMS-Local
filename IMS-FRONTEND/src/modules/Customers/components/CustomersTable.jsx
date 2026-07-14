import { Check, Download, Eye, Pencil, Plus, Printer, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { ActionMenu, DataTable, FilterBar } from '../../../components/erp'
import { formatCurrency } from '../../../utils/helpers'
import StatusBadge from './StatusBadge'

const COLUMN_STORAGE_KEY = 'ims.customers.visibleColumns.productsParity.v3'
const DEFAULT_VISIBLE_COLUMNS = ['name', 'email', 'phone', 'company', 'status', 'actions']
const LOCKED_COLUMNS = ['name', 'actions']
const QUICK_STATUS_OPTIONS = ['Active', 'Inactive']
const CUSTOMER_COLUMN_WIDTHS = {
  name: 300,
  email: 270,
  phone: 170,
  company: 230,
  address: 260,
  gstNumber: 150,
  totalOrders: 100,
  totalPurchases: 130,
  outstandingBalance: 136,
  creditLimit: 130,
  lastActivity: 150,
  createdAt: 140,
  status: 120,
  actions: 82,
}

function withCustomerColumnWidth(column) {
  const width = CUSTOMER_COLUMN_WIDTHS[column.key]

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
      ...column.style,
      ...widthStyle,
    },
    headerStyle: {
      ...column.headerStyle,
      ...widthStyle,
    },
  }
}

function getCustomerInitials(customer) {
  const source = String(customer?.name || customer?.company || 'Customer').trim()
  const parts = source.split(/\s+/).filter(Boolean)

  if (parts.length === 0) {
    return 'CU'
  }

  return parts
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

function escapeCsvValue(value) {
  const text = String(value ?? '')

  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }

  return text
}

function exportCustomersCsv(customers) {
  const headers = [
    'Customer',
    'Code',
    'Email',
    'Phone',
    'Company',
    'Status',
    'Credit Limit',
    'Outstanding',
    'Last Activity',
  ]
  const rows = customers.map((customer) => [
    customer.name,
    customer.customerCode || customer.id,
    customer.email,
    customer.phone,
    customer.company || 'Individual',
    customer.status || 'Active',
    customer.creditLimit ?? '',
    customer.outstandingBalance ?? '',
    customer.lastActivity || customer.updatedAt || customer.createdAt || '',
  ])
  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCsvValue).join(','))
    .join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'CustomerMaster.csv'
  link.click()
  URL.revokeObjectURL(url)
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function printCustomers(customers) {
  const rows = customers.map((customer) => `
    <tr>
      <td>${escapeHtml(customer.name)}</td>
      <td>${escapeHtml(customer.customerCode || customer.id)}</td>
      <td>${escapeHtml(customer.email)}</td>
      <td>${escapeHtml(customer.phone)}</td>
      <td>${escapeHtml(customer.company || 'Individual')}</td>
      <td>${escapeHtml(customer.status || 'Active')}</td>
      <td>${escapeHtml(formatCurrency(customer.outstandingBalance || 0))}</td>
    </tr>
  `).join('')
  const printWindow = window.open('', '_blank', 'width=1100,height=800')

  if (!printWindow) {
    return
  }

  printWindow.document.write(`
    <html>
      <head>
        <title>Customer Master</title>
        <style>
          body { font-family: Segoe UI, Arial, sans-serif; color: #0f172a; padding: 20px; }
          h1 { font-size: 18px; margin: 0 0 12px; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; }
          th, td { border: 1px solid #d1d5db; padding: 6px; text-align: left; vertical-align: middle; }
          th { background: #f8fafc; }
        </style>
      </head>
      <body>
        <h1>Customer Master</h1>
        <table>
          <thead>
            <tr>
              <th>Customer</th>
              <th>Code</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Company</th>
              <th>Status</th>
              <th>Outstanding</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </body>
    </html>
  `)
  printWindow.document.close()
  printWindow.focus()
  printWindow.print()
}

function getCustomerId(customer) {
  return customer?.id ?? customer?.customerId ?? customer?.customerCode ?? ''
}

function formatDate(value) {
  if (value === undefined || value === null || value === '') {
    return '-'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return '-'
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}

function getDateSortValue(value) {
  if (value === undefined || value === null || value === '') {
    return 0
  }

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 0 : date.getTime()
}

export default function CustomersTable({
  customers,
  loading,
  canEdit,
  canDelete,
  canCreate,
  companyFilter,
  companyOptions,
  statusFilter,
  statusOptions,
  balanceFilter,
  onCompanyFilter,
  onStatusFilter,
  onBalanceFilter,
  onCreate,
  onView,
  onEdit,
  onDelete,
  onBulkDelete,
  onStatusChange,
}) {
  const [openStatusMenuId, setOpenStatusMenuId] = useState(null)
  const [selectedCustomerIds, setSelectedCustomerIds] = useState([])
  const rowCount = Array.isArray(customers) ? customers.length : 0
  const isCompactResultSet = !loading && rowCount > 0 && rowCount <= 8
  const selectedCustomers = useMemo(() => {
    const selectedIdSet = new Set(selectedCustomerIds.map(String))
    return customers.filter((customer) => selectedIdSet.has(String(getCustomerId(customer))))
  }, [customers, selectedCustomerIds])
  const hasSelectedCustomers = selectedCustomers.length > 0

  function clearSelection() {
    setSelectedCustomerIds([])
  }

  function handleBulkDelete() {
    if (!canDelete || selectedCustomers.length === 0) {
      return
    }

    onBulkDelete?.(selectedCustomers, clearSelection)
  }

  useEffect(() => {
    function handlePointerDown(event) {
      if (!event.target.closest?.('[data-customer-status-menu="true"]')) {
        setOpenStatusMenuId(null)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [])

  const columns = useMemo(() => [
    {
      key: 'name',
      label: 'Customer',
      className: 'customers-col-name',
      mobileLabel: 'Name',
      mobilePrimary: true,
      sortable: true,
      searchValue: (customer) =>
        [
          customer.name,
          customer.customerCode,
          customer.email,
          customer.phone,
          customer.company,
          customer.address,
          customer.status,
        ].join(' '),
      render: (customer) => (
        <div className="customers-table__identity">
          <span className="customers-table__avatar" aria-hidden="true">
            {getCustomerInitials(customer)}
          </span>
          <div className="customers-page__table-stack">
            <strong title={customer.name || 'Unnamed customer'}>
              {customer.name || 'Unnamed customer'}
            </strong>
            <span title={customer.customerCode || customer.id}>
              {customer.customerCode || customer.id}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'email',
      label: 'Email',
      className: 'customers-col-email',
      sortable: true,
      render: (customer) => (
        <span className="customers-cell-text" title={customer.email || 'Not provided'}>
          {customer.email || 'Not provided'}
        </span>
      ),
    },
    {
      key: 'phone',
      label: 'Phone',
      className: 'customers-col-phone',
      sortable: true,
      render: (customer) => (
        <span className="customers-cell-text customers-cell-text--nowrap" title={customer.phone || 'Not provided'}>
          {customer.phone || 'Not provided'}
        </span>
      ),
    },
    {
      key: 'company',
      label: 'Company',
      className: 'customers-col-company',
      sortable: true,
      render: (customer) => (
        <span className="customers-cell-text customers-cell-text--nowrap" title={customer.company || 'Individual'}>
          {customer.company || 'Individual'}
        </span>
      ),
    },
    {
      key: 'address',
      label: 'Address',
      className: 'customers-col-address',
      mobileDescription: true,
      sortable: true,
      render: (customer) => (
        <span className="customers-cell-text customers-cell-text--wrap" title={customer.address || 'Address not set'}>
          {customer.address || 'Address not set'}
        </span>
      ),
    },
    {
      key: 'gstNumber',
      label: 'GST',
      className: 'customers-col-gst',
      sortable: true,
      render: (customer) => (
        <span className="customers-cell-text customers-cell-text--nowrap" title={customer.gstNumber || 'Not provided'}>
          {customer.gstNumber || 'Not provided'}
        </span>
      ),
    },
    {
      key: 'totalOrders',
      label: 'Orders',
      className: 'is-numeric customers-col-orders',
      sortable: true,
      sortValue: (customer) => Number(customer.totalOrders || 0),
      render: (customer) => Number(customer.totalOrders || 0),
    },
    {
      key: 'totalPurchases',
      label: 'Purchases',
      className: 'is-numeric customers-col-purchases',
      sortable: true,
      sortValue: (customer) => Number(customer.totalPurchases || 0),
      render: (customer) => formatCurrency(customer.totalPurchases || 0),
    },
    {
      key: 'outstandingBalance',
      label: 'Outstanding',
      className: 'is-numeric customers-col-outstanding',
      sortable: true,
      sortValue: (customer) => Number(customer.outstandingBalance || 0),
      render: (customer) => formatCurrency(customer.outstandingBalance || 0),
    },
    {
      key: 'creditLimit',
      label: 'Credit Limit',
      className: 'is-numeric customers-col-credit-limit',
      sortable: true,
      sortValue: (customer) => Number(customer.creditLimit || 0),
      render: (customer) => formatCurrency(customer.creditLimit || 0),
    },
    {
      key: 'lastActivity',
      label: 'Last Activity',
      className: 'customers-col-last-activity',
      sortable: true,
      sortValue: (customer) => getDateSortValue(customer.lastActivity || customer.updatedAt || customer.createdAt),
      render: (customer) => {
        const dateText = formatDate(customer.lastActivity || customer.updatedAt || customer.createdAt)

        return (
          <span className="customers-cell-text customers-cell-text--date" title={dateText}>
            {dateText}
          </span>
        )
      },
    },
    {
      key: 'createdAt',
      label: 'Created',
      className: 'customers-col-created',
      sortable: true,
      sortValue: (customer) => getDateSortValue(customer.createdAt),
      render: (customer) => {
        const dateText = formatDate(customer.createdAt)

        return (
          <span className="customers-cell-text customers-cell-text--date" title={dateText}>
            {dateText}
          </span>
        )
      },
    },
    {
      key: 'status',
      label: 'Status',
      className: 'customers-col-status',
      mobileStatus: true,
      sortable: true,
      render: (customer) => {
        const currentStatus = customer.status || 'Active'
        const isMenuOpen = openStatusMenuId === customer.id

        return (
          <div className="customers-status-menu" data-customer-status-menu="true">
            <StatusBadge
              status={currentStatus}
              onClick={onStatusChange ? (event) => {
                event.stopPropagation()
              } : undefined}
              onDoubleClick={onStatusChange ? (event) => {
                event.stopPropagation()
                setOpenStatusMenuId((currentValue) => (
                  currentValue === customer.id ? null : customer.id
                ))
              } : undefined}
              onKeyDown={onStatusChange ? (event) => {
                event.stopPropagation()

                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  setOpenStatusMenuId((currentValue) => (
                    currentValue === customer.id ? null : customer.id
                  ))
                }
              } : undefined}
              title={`Double-click to update status for ${customer.name || 'customer'}`}
            />

            {isMenuOpen ? (
              <div
                className="customers-status-menu__popover"
                role="menu"
                aria-label={`Update status for ${customer.name || 'customer'}`}
              >
                {QUICK_STATUS_OPTIONS.map((status) => {
                  const isCurrent = String(currentStatus).toLowerCase() === status.toLowerCase()

                  return (
                    <button
                      key={status}
                      type="button"
                      className="customers-status-menu__option"
                      role="menuitem"
                      disabled={isCurrent}
                      onClick={(event) => {
                        event.stopPropagation()

                        if (isCurrent) {
                          return
                        }

                        setOpenStatusMenuId(null)
                        onStatusChange(customer, { status, reason: '' })
                      }}
                    >
                      <StatusBadge status={status} />
                      {isCurrent ? (
                        <span className="customers-status-menu__current">Current</span>
                      ) : null}
                    </button>
                  )
                })}
              </div>
            ) : null}
          </div>
        )
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      className: 'customers-col-actions',
      searchable: false,
      render: (customer) => (
        <ActionMenu
          iconOnly
          label={`Actions for ${customer.name || 'customer'}`}
          actions={[
            {
              key: 'view',
              label: 'View',
              icon: Eye,
              onClick: () => onView(customer),
            },
            canEdit ? {
              key: 'edit',
              label: 'Edit',
              icon: Pencil,
              onClick: () => onEdit(customer),
            } : null,
            canDelete ? {
              key: 'delete',
              label: 'Delete',
              icon: Trash2,
              variant: 'danger',
              onClick: () => onDelete(customer),
            } : null,
          ]}
        />
      ),
    },
  ], [canDelete, canEdit, onDelete, onEdit, onStatusChange, onView, openStatusMenuId])
  const sizedColumns = useMemo(() => columns.map(withCustomerColumnWidth), [columns])

  const filterContent = (
    <FilterBar className="customers-page__filters" ariaLabel="Customer table filters">
      <label className="customers-page__company-filter">
        <select
          value={companyFilter}
          onChange={(event) => onCompanyFilter(event.target.value)}
          aria-label="Filter customers by company"
        >
          {companyOptions.map((company) => (
            <option key={company} value={company}>
              {company === 'all' ? 'Company' : company}
            </option>
          ))}
        </select>
      </label>
      <label className="customers-page__status-filter">
        <select
          value={statusFilter}
          onChange={(event) => onStatusFilter(event.target.value)}
          aria-label="Filter customers by status"
        >
          {statusOptions.map((status) => (
            <option key={status} value={status}>
              {status === 'all' ? 'All statuses' : status}
            </option>
          ))}
        </select>
      </label>
      <label className="customers-page__balance-filter">
        <select
          value={balanceFilter}
          onChange={(event) => onBalanceFilter(event.target.value)}
          aria-label="Filter customers by balance"
        >
          <option value="all">Balance</option>
          <option value="outstanding">Outstanding</option>
          <option value="clear">Clear</option>
        </select>
      </label>
    </FilterBar>
  )

  const toolbarContent = (
    <FilterBar className="customers-page__toolbar-actions" ariaLabel="Customer table actions">
      {canCreate ? (
        <button type="button" className="button button-primary customers-table__add-button" onClick={onCreate}>
          <Plus size={15} />
          Add Customer
        </button>
      ) : null}
    </FilterBar>
  )

  const selectedToolbarContent = hasSelectedCustomers ? (
    <FilterBar className="customers-table__selection-actions" ariaLabel="Selected customer actions">
      <div className="customers-selection-summary" aria-live="polite">
        <Check size={15} />
        <strong>{selectedCustomers.length} selected</strong>
      </div>
      <button
        type="button"
        className="button button-secondary customers-table__selection-button"
        onClick={() => exportCustomersCsv(selectedCustomers)}
      >
        <Download size={15} />
        Export
      </button>
      <button
        type="button"
        className="button button-secondary customers-table__selection-button"
        onClick={() => printCustomers(selectedCustomers)}
      >
        <Printer size={15} />
        Print
      </button>
      {canDelete ? (
        <button
          type="button"
          className="button button-secondary customers-table__selection-button customers-table__selection-button--danger"
          onClick={handleBulkDelete}
        >
          <Trash2 size={15} />
          Delete
        </button>
      ) : null}
      <button
        type="button"
        className="button button-secondary customers-table__selection-button"
        onClick={clearSelection}
      >
        Clear
      </button>
    </FilterBar>
  ) : null

  return (
    <div
      className={`customers-page__directory-card customers-page__directory-card--erp-compact ${isCompactResultSet ? 'customers-page__directory-card--compact-results' : ''
        }`.trim()}
    >
      <DataTable
        className="customers-data-table--compact"
        rows={customers}
        columns={sizedColumns}
        loading={loading}
        searchKeys={[
          'name',
          'customerCode',
          'email',
          'phone',
          'company',
          'address',
          'status',
          'gstNumber',
          'taxNumber',
        ]}
        searchPlaceholder="Search Customers..."
        emptyMessage="No customers found."
        defaultPageSize={20}
        defaultSortKey="name"
        defaultSortDirection="asc"
        columnStorageKey={COLUMN_STORAGE_KEY}
        defaultVisibleColumnKeys={DEFAULT_VISIBLE_COLUMNS}
        lockedColumnKeys={LOCKED_COLUMNS}
        showSearch={!hasSelectedCustomers}
        splitToolbar
        filterContent={hasSelectedCustomers ? selectedToolbarContent : filterContent}
        toolbarContent={toolbarContent}
        rowClassName={(customer) =>
          selectedCustomerIds.includes(String(getCustomerId(customer))) ? 'is-selected' : ''
        }
        enableRowSelection
        selectedRowKeys={selectedCustomerIds}
        onSelectionChange={setSelectedCustomerIds}
        keyField="id"
      />
    </div>
  )
}
