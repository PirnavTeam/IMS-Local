import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Check,
  Download,
  Eye,
  LoaderCircle,
  Mail,
  Plus,
  ReceiptText,
  RefreshCw,
  Trash2,
  UserRound,
} from 'lucide-react'
import {
  deleteInvoice,
  downloadInvoicePdf,
  getInvoiceById,
  getInvoices,
  sendInvoiceEmail,
} from '../../../api/businessApi'
import { showToast } from '../../../components/common/toast'
import { ActionMenu, DataTable, FilterBar, StatusBadge } from '../../../components/erp'
import FormModal from '../../../layouts/FormModal'
import { useAuth } from '../../../hooks/useAuth'
import { formatCurrency, formatDate, getToday } from '../../../utils/helpers'
import './Sales.css'

export const INVOICE_WORKFLOW_UPDATED_EVENT = 'ims:invoice-workflow-updated'
const PRODUCT_CATALOG_UPDATED_EVENT = 'ims:product-catalog-updated'

function getInvoiceRowKey(invoice) {
  return String(invoice?.id ?? invoice?.invoiceId ?? invoice?.invoiceNumber ?? '')
}

function addDays(dateValue, days) {
  const date = new Date(`${dateValue}T00:00:00`)

  if (Number.isNaN(date.getTime())) {
    return getToday()
  }

  date.setDate(date.getDate() + days)
  return date.toISOString().slice(0, 10)
}

function toNumber(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function toApiId(value, label) {
  const parsed = Number(value)

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${label} must be selected from live API records.`)
  }

  return parsed
}

function isApiRecord(record) {
  return Number.isInteger(Number(record?.id ?? record?.customerId ?? record?.productId))
}

function getStatusKey(status, balanceAmount = 0, dueDate = '') {
  const normalizedStatus = String(status || '').trim().toLowerCase()
  const isOverdue =
    Number(balanceAmount) > 0 &&
    dueDate &&
    new Date(`${dueDate}T23:59:59`) < new Date()

  if (isOverdue) return 'overdue'
  if (normalizedStatus.includes('unpaid')) return 'unpaid'
  if (normalizedStatus.includes('partial')) return 'partial'
  if (normalizedStatus.includes('paid')) return 'paid'
  return 'unpaid'
}

function getStatusLabel(status, balanceAmount, dueDate) {
  const statusKey = getStatusKey(status, balanceAmount, dueDate)
  const labels = {
    paid: 'Paid',
    partial: 'Partial',
    overdue: 'Overdue',
    unpaid: 'Unpaid',
  }

  return labels[statusKey]
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')

  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

function InvoiceStatusBadge({ status, balanceAmount, dueDate }) {
  return <StatusBadge status={getStatusLabel(status, balanceAmount, dueDate)} />
}

export default function Sales() {
  const { hasPermission } = useAuth()
  const navigate = useNavigate()
  const [invoices, setInvoices] = useState([])
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [actionId, setActionId] = useState('')
  const [detailsTarget, setDetailsTarget] = useState(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [detailedInvoice, setDetailedInvoice] = useState(null)

  const canCreate = hasPermission('sales', 'create') || hasPermission('accounting', 'create')
  const canDelete = hasPermission('sales', 'delete') || hasPermission('accounting', 'delete')

  const loadInvoiceWorkspace = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setIsLoading(true)
    }

    setError('')

    try {
      const response = await getInvoices()

      if (response.success) {
        setInvoices(response.data ?? [])
      } else {
        setInvoices([])
        setError(response.error || 'Unable to load invoice workspace.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load invoice workspace.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadInvoiceWorkspace()
  }, [loadInvoiceWorkspace])

  const summary = useMemo(() => {
    const totalValue = invoices.reduce(
      (sum, invoice) => sum + Number(invoice.totalAmount || 0),
      0,
    )
    const paidValue = invoices.reduce(
      (sum, invoice) => sum + Number(invoice.paidAmount || 0),
      0,
    )
    const balanceValue = invoices.reduce(
      (sum, invoice) => sum + Number(invoice.balanceAmount || 0),
      0,
    )
    const overdueCount = invoices.filter((invoice) =>
      getStatusKey(invoice.status, invoice.balanceAmount, invoice.dueDate) === 'overdue',
    ).length

    return {
      total: invoices.length,
      totalValue,
      paidValue,
      balanceValue,
      overdueCount,
    }
  }, [invoices])

  const selectedInvoices = useMemo(() => {
    const selectedSet = new Set(selectedInvoiceIds.map(String))
    return invoices.filter((invoice) => selectedSet.has(getInvoiceRowKey(invoice)))
  }, [invoices, selectedInvoiceIds])

  const tableInvoices = useMemo(
    () => invoices.map((invoice, index) => ({
      ...invoice,
      __rowKey: getInvoiceRowKey(invoice) || `invoice-${index}`,
    })),
    [invoices],
  )

  async function handleDownloadPdf(invoice) {
    const id = invoice.invoiceId || invoice.id
    setActionId(`pdf-${id}`)

    try {
      const response = await downloadInvoicePdf(
        id,
        `${invoice.invoiceNumber || `invoice-${id}`}.pdf`,
      )

      if (!response.success) {
        showToast({
          type: 'error',
          title: 'Invoices',
          message: response.error || 'Unable to download invoice PDF.',
        })
        return
      }

      saveBlob(response.blob, response.filename)
      showToast({
        type: 'success',
        title: 'Invoices',
        message: 'Invoice PDF downloaded.',
      })
    } finally {
      setActionId('')
    }
  }

  async function handleSendEmail(invoice) {
    const id = invoice.invoiceId || invoice.id
    setActionId(`email-${id}`)

    try {
      const response = await sendInvoiceEmail(id)

      showToast({
        type: response.success ? 'success' : 'error',
        title: 'Invoices',
        message: response.message || response.error || 'Unable to send invoice email.',
      })
    } finally {
      setActionId('')
    }
  }

  async function confirmDeleteInvoice() {
    if (!deleteTarget) {
      return
    }

    const targets = deleteTarget.invoices || [deleteTarget]
    const ids = targets.map((invoice) => invoice.invoiceId || invoice.id)
    setActionId(deleteTarget.invoices ? 'delete-selected' : `delete-${ids[0]}`)

    try {
      const responses = await Promise.all(ids.map((id) => deleteInvoice(id)))
      const failedResponse = responses.find((response) => !response.success)

      if (failedResponse) {
        showToast({
          type: 'error',
          title: 'Invoices',
          message: failedResponse.error || 'One or more invoices could not be deleted.',
        })
        await loadInvoiceWorkspace({ silent: true })
        return
      }

      const deletedIds = new Set(ids.map(String))
      setInvoices((currentValue) =>
        currentValue.filter((invoice) =>
          !deletedIds.has(String(invoice.invoiceId || invoice.id))),
      )
      setSelectedInvoiceIds([])
      setDeleteTarget(null)
      window.dispatchEvent(new CustomEvent(INVOICE_WORKFLOW_UPDATED_EVENT))
      showToast({
        type: 'success',
        title: 'Invoices',
        message: targets.length === 1
          ? 'Invoice deleted successfully.'
          : `${targets.length} invoices deleted successfully.`,
      })
    } finally {
      setActionId('')
    }
  }

  async function handleViewDetails(invoice) {
    const id = invoice.invoiceId || invoice.id
    setDetailsTarget(invoice)
    setDetailsLoading(true)
    setDetailedInvoice(null)
    try {
      const response = await getInvoiceById(id)
      if (response.success) {
        setDetailedInvoice(response.data)
      } else {
        showToast({
          type: 'error',
          title: 'Invoices',
          message: response.error || 'Unable to load invoice details.',
        })
        setDetailsTarget(null)
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Invoices',
        message: err instanceof Error ? err.message : 'Unable to load invoice details.',
      })
      setDetailsTarget(null)
    } finally {
      setDetailsLoading(false)
    }
  }

  const invoiceColumns = [
    {
      key: 'invoiceNumber',
      label: 'Invoice',
      sortable: true,
      mobilePrimary: true,
      tableWidth: 220,
      style: { width: 220, minWidth: 220 },
      searchValue: (invoice) =>
        `${invoice.invoiceNumber || invoice.invoiceId || invoice.id} ${invoice.customerName || invoice.customer || ''} ${invoice.status || ''}`,
      render: (invoice) => {
        const id = invoice.invoiceId || invoice.id

        return (
          <div className="sales-page__invoice-cell">
            <span className="sales-page__invoice-icon">
              <ReceiptText size={16} />
            </span>
            <div>
              <strong>{invoice.invoiceNumber || `INV-${id}`}</strong>
              <span>Due {invoice.dueDate ? formatDate(invoice.dueDate) : 'not set'}</span>
            </div>
          </div>
        )
      },
    },
    {
      key: 'customerName',
      label: 'Customer',
      sortable: true,
      tableWidth: 300,
      style: { width: 300, minWidth: 300 },
      searchValue: (invoice) => invoice.customerName || invoice.customer || '',
      render: (invoice) => (
        <div className="sales-page__customer-cell">
          <UserRound size={15} />
          <span>{invoice.customerName || invoice.customer || 'No customer'}</span>
        </div>
      ),
    },
    {
      key: 'invoiceDate',
      label: 'Date',
      sortable: true,
      tableWidth: 160,
      style: { width: 160, minWidth: 160 },
      sortValue: (invoice) => new Date(invoice.invoiceDate || 0).getTime() || 0,
      render: (invoice) => (invoice.invoiceDate ? formatDate(invoice.invoiceDate) : 'Not set'),
    },
    {
      key: 'itemCount',
      label: 'Items',
      sortable: true,
      tableWidth: 90,
      style: { width: 90, minWidth: 90 },
      render: (invoice) => invoice.itemCount || invoice.items?.length || 1,
    },
    {
      key: 'totalAmount',
      label: 'Total',
      sortable: true,
      tableWidth: 130,
      style: { width: 130, minWidth: 130 },
      sortValue: (invoice) => Number(invoice.totalAmount || 0),
      render: (invoice) => formatCurrency(invoice.totalAmount),
    },
    {
      key: 'paidAmount',
      label: 'Paid',
      sortable: true,
      tableWidth: 210,
      style: { width: 210, minWidth: 210 },
      sortValue: (invoice) => Number(invoice.paidAmount || 0),
      render: (invoice) => (
        <div className="sales-page__money-stack">
          <strong>{formatCurrency(invoice.paidAmount)}</strong>
          <span>Balance {formatCurrency(invoice.balanceAmount)}</span>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      mobileStatus: true,
      tableWidth: 100,
      style: { width: 100, minWidth: 100 },
      render: (invoice) => (
        <InvoiceStatusBadge
          status={invoice.status}
          balanceAmount={invoice.balanceAmount}
          dueDate={invoice.dueDate}
        />
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      searchable: false,
      hideable: false,
      className: 'sales-page__col-actions',
      tableWidth: 70,
      style: { width: 70, minWidth: 70, maxWidth: 70 },
      headerStyle: { width: 70, minWidth: 70, maxWidth: 70 },
      render: (invoice) => {
        const id = invoice.invoiceId || invoice.id

        return (
          <ActionMenu
            iconOnly
            label={`Actions for ${invoice.invoiceNumber || id}`}
            actions={[
              {
                key: 'details',
                label: 'View Details',
                icon: Eye,
                onClick: () => handleViewDetails(invoice),
              },
              {
                key: 'pdf',
                label: actionId === `pdf-${id}` ? 'Downloading...' : 'Download PDF',
                icon: actionId === `pdf-${id}` ? LoaderCircle : Download,
                disabled: actionId === `pdf-${id}`,
                onClick: () => handleDownloadPdf(invoice),
              },
              {
                key: 'email',
                label: actionId === `email-${id}` ? 'Sending...' : 'Send Email',
                icon: actionId === `email-${id}` ? LoaderCircle : Mail,
                disabled: actionId === `email-${id}`,
                onClick: () => handleSendEmail(invoice),
              },
              canDelete ? {
                key: 'delete',
                label: 'Delete',
                icon: Trash2,
                variant: 'danger',
                disabled: actionId === `delete-${id}`,
                onClick: () => setDeleteTarget(invoice),
              } : null,
            ]}
          />
        )
      },
    },
  ]

  return (
    <div className="page sales-page">
      <header className="sales-page__compact-header" aria-label="Sales invoice summary">
        <div className="sales-page__compact-main">
          <h1>Sales</h1>
          <div className="sales-page__metrics" aria-label="Invoice metrics">
            <span className="sales-page__metric sales-page__metric--success">
              {summary.total} Invoices
            </span>
            <span className="sales-page__metric sales-page__metric--info">
              {formatCurrency(summary.totalValue)} Sales
            </span>
            <span className="sales-page__metric sales-page__metric--warning">
              {formatCurrency(summary.balanceValue)} Outstanding
            </span>
            <span className="sales-page__metric sales-page__metric--value">
              {formatCurrency(summary.paidValue)} Paid
            </span>
          </div>
        </div>
      </header>

      {error ? (
        <div className="message-box message-box--error" role="alert">
          {error}
          <button
            type="button"
            className="button button-secondary"
            onClick={() => loadInvoiceWorkspace()}
            disabled={isLoading}
          >
            <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />
            Retry
          </button>
        </div>
      ) : null}

      <div className="card sales-page__table-card">
        <DataTable
          className="sales-page__table"
          rows={tableInvoices}
          columns={invoiceColumns}
          loading={isLoading}
          defaultPageSize={20}
          defaultSortKey="invoiceDate"
          defaultSortDirection="desc"
          splitToolbar
          showSearch={selectedInvoices.length === 0}
          searchPlaceholder="Search invoices or customers..."
          toolbarContent={selectedInvoices.length === 0 ? (
            <FilterBar className="sales-page__toolbar-actions">
              <button
                type="button"
                className="button button-secondary"
                onClick={() => loadInvoiceWorkspace()}
                disabled={isLoading}
              >
                <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />
                Refresh
              </button>
              {canCreate ? (
                <button
                  type="button"
                  className="button button-primary sales-page__add-button"
                  onClick={() => navigate('/inventory/sales/create')}
                >
                  <Plus size={16} />
                  Create Invoice
                </button>
              ) : null}
            </FilterBar>
          ) : null}
          filterContent={selectedInvoices.length > 0 ? (
            <FilterBar className="sales-page__selection-actions" ariaLabel="Selected invoice actions">
              <div className="sales-selection-summary" aria-live="polite">
                <Check size={15} />
                <strong>{selectedInvoices.length} selected</strong>
              </div>
              <button
                type="button"
                className="button button-secondary sales-page__selection-button"
                onClick={async () => {
                  for (const invoice of selectedInvoices) {
                    await handleDownloadPdf(invoice)
                  }
                }}
                disabled={Boolean(actionId)}
              >
                <Download size={15} />
                PDFs
              </button>
              <button
                type="button"
                className="button button-secondary sales-page__selection-button"
                onClick={async () => {
                  for (const invoice of selectedInvoices) {
                    await handleSendEmail(invoice)
                  }
                }}
                disabled={Boolean(actionId)}
              >
                <Mail size={15} />
                Email
              </button>
              {canDelete ? (
                <button
                  type="button"
                  className="button button-secondary sales-page__selection-button sales-page__selection-button--danger"
                  onClick={() => setDeleteTarget({ invoices: selectedInvoices })}
                  disabled={Boolean(actionId)}
                >
                  <Trash2 size={15} />
                  Delete
                </button>
              ) : null}
              <button
                type="button"
                className="button button-secondary sales-page__selection-button"
                onClick={() => setSelectedInvoiceIds([])}
              >
                Clear
              </button>
            </FilterBar>
          ) : null}
          columnStorageKey="ims.sales.visibleColumns.compact.v3"
          defaultVisibleColumnKeys={['invoiceNumber', 'customerName', 'invoiceDate', 'itemCount', 'totalAmount', 'paidAmount', 'status', 'actions']}
          fitExplicitColumnsToContainer
          enableRowSelection
          selectedRowKeys={selectedInvoiceIds}
          onSelectionChange={setSelectedInvoiceIds}
          keyField="__rowKey"
          emptyMessage="No invoices available."
        />
      </div>



      {deleteTarget ? (
        <FormModal
          title="Delete Invoice"
          subtitle="Deleting restores the stock movements created by this invoice."
          onClose={() => (actionId ? undefined : setDeleteTarget(null))}
          dialogClassName="sales-page__confirm-dialog"
        >
          <div className="sales-page__confirm-content">
            <div className="sales-page__confirm-icon">
              <AlertCircle size={22} />
            </div>
            <div>
              <h3>
                {deleteTarget.invoices
                  ? `${deleteTarget.invoices.length} selected invoices`
                  : deleteTarget.invoiceNumber || `Invoice ${deleteTarget.id}`}
              </h3>
              <p>
                {deleteTarget.invoices
                  ? 'This removes the selected invoice records and reverses their recorded stock deductions.'
                  : 'This removes the invoice record and reverses the stock deduction recorded for it.'}
              </p>
            </div>
          </div>
          <div className="button-row sales-page__confirm-actions">
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setDeleteTarget(null)}
              disabled={Boolean(actionId)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button button-danger"
              onClick={confirmDeleteInvoice}
              disabled={Boolean(actionId)}
            >
              {actionId ? <LoaderCircle size={16} className="animate-spin" /> : <Trash2 size={16} />}
              {deleteTarget.invoices ? 'Delete Invoices' : 'Delete Invoice'}
            </button>
          </div>
        </FormModal>
      ) : null}

      {detailsTarget ? (
        <FormModal
          title={detailedInvoice ? `Invoice Details: ${detailedInvoice.invoiceNumber || detailedInvoice.id}` : 'Loading Details...'}
          subtitle={detailedInvoice ? `Issued on ${formatDate(detailedInvoice.invoiceDate)}` : 'Please wait while we fetch the invoice information.'}
          onClose={() => {
            if (!detailsLoading) {
              setDetailsTarget(null)
              setDetailedInvoice(null)
            }
          }}
          dialogClassName="invoice-details-modal"
        >
          {detailsLoading ? (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '200px' }}>
              <LoaderCircle className="animate-spin" size={32} style={{ color: '#0284c7' }} />
            </div>
          ) : detailedInvoice ? (
            <div className="invoice-details">
              <div className="invoice-details__grid">
                <div className="invoice-details__section">
                  <h3>Customer Information</h3>
                  <p><strong>Name:</strong> {detailedInvoice.customerName || detailedInvoice.customer || 'N/A'}</p>
                  <p><strong>Email:</strong> {detailedInvoice.customerEmail || 'N/A'}</p>
                  <p>
                    <strong>Address:</strong>
                    <br />
                    <span style={{ whiteSpace: 'pre-line' }}>{detailedInvoice.billingAddress || detailedInvoice.customerAddress || 'N/A'}</span>
                  </p>
                  <p><strong>GSTIN:</strong> {detailedInvoice.gstin || 'N/A'}</p>
                </div>
                <div className="invoice-details__section">
                  <h3>Payment Status</h3>
                  <p>
                    <strong>Status:</strong>{' '}
                    <InvoiceStatusBadge
                      status={detailedInvoice.status}
                      balanceAmount={detailedInvoice.balanceAmount}
                      dueDate={detailedInvoice.dueDate}
                    />
                  </p>
                  <p><strong>Total Amount:</strong> {formatCurrency(detailedInvoice.totalAmount)}</p>
                  <p><strong>Paid Amount:</strong> {formatCurrency(detailedInvoice.paidAmount)}</p>
                  <p><strong>Balance Due:</strong> {formatCurrency(detailedInvoice.balanceAmount)}</p>
                </div>
                <div className="invoice-details__section">
                  <h3>Other Details</h3>
                  <p><strong>Payment Terms:</strong> {detailedInvoice.paymentTerms || 'Due on Receipt'}</p>
                  <p><strong>Due Date:</strong> {detailedInvoice.dueDate ? formatDate(detailedInvoice.dueDate) : 'N/A'}</p>
                  <p><strong>Sales Person:</strong> {detailedInvoice.salesPerson || 'N/A'}</p>
                  <p><strong>Reference:</strong> {detailedInvoice.reference || 'N/A'}</p>
                </div>
              </div>

              <div>
                <h4 className="invoice-details__items-title">Invoice Items</h4>
                <div className="invoice-details__items-table-wrapper">
                  <table className="invoice-details__items-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>HSN/SAC</th>
                        <th>Qty</th>
                        <th>Unit Price</th>
                        <th>Discount (%)</th>
                        <th>Tax (%)</th>
                        <th style={{ textAlign: 'right' }}>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailedInvoice.items && detailedInvoice.items.length > 0 ? (
                        detailedInvoice.items.map((item, idx) => {
                          const qty = Number(item.quantity || 0)
                          const price = Number(item.price || item.unitPrice || 0)
                          const discPercent = Number(item.discount || 0)
                          const taxPercent = Number(item.tax || 0)
                          const gross = qty * price
                          const discAmount = gross * (discPercent / 100)
                          const taxable = gross - discAmount
                          const taxAmount = taxable * (taxPercent / 100)
                          const total = taxable + taxAmount

                          return (
                            <tr key={item.id || idx}>
                              <td>{item.productName || item.product?.name || 'N/A'}</td>
                              <td>{item.productSku || item.hsn || 'N/A'}</td>
                              <td>{qty}</td>
                              <td>{formatCurrency(price)}</td>
                              <td>{discPercent}%</td>
                              <td>{taxPercent}%</td>
                              <td style={{ textAlign: 'right' }}>{formatCurrency(total || item.total)}</td>
                            </tr>
                          )
                        })
                      ) : (
                        <tr>
                          <td colSpan="7" style={{ textAlign: 'center' }}>No items found</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="invoice-details__footer-grid">
                <div className="invoice-details__notes">
                  <h4>Notes / Remarks</h4>
                  <p style={{ margin: 0 }}>{detailedInvoice.notes || 'No notes added to this invoice.'}</p>
                </div>
                <div className="invoice-details__totals">
                  <div className="invoice-details__totals-row">
                    <span>Subtotal:</span>
                    <span>{formatCurrency(detailedInvoice.subTotal || (detailedInvoice.totalAmount - (detailedInvoice.totalTax || 0)))}</span>
                  </div>
                  <div className="invoice-details__totals-row">
                    <span>Total Tax:</span>
                    <span>{formatCurrency(detailedInvoice.totalTax || 0)}</span>
                  </div>
                  {detailedInvoice.totalDiscount > 0 ? (
                    <div className="invoice-details__totals-row">
                      <span>Total Discount:</span>
                      <span>{formatCurrency(detailedInvoice.totalDiscount)}</span>
                    </div>
                  ) : null}
                  <div className="invoice-details__totals-row invoice-details__totals-row--grand">
                    <span>Grand Total:</span>
                    <span>{formatCurrency(detailedInvoice.totalAmount)}</span>
                  </div>
                </div>
              </div>

              <div className="invoice-details__actions">
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => handleDownloadPdf(detailedInvoice)}
                  disabled={actionId === `pdf-${detailedInvoice.id}`}
                >
                  {actionId === `pdf-${detailedInvoice.id}` ? <LoaderCircle className="animate-spin" size={15} /> : <Download size={15} />}
                  Download PDF
                </button>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => handleSendEmail(detailedInvoice)}
                  disabled={actionId === `email-${detailedInvoice.id}`}
                >
                  {actionId === `email-${detailedInvoice.id}` ? <LoaderCircle className="animate-spin" size={15} /> : <Mail size={15} />}
                  Send Email
                </button>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => {
                    setDetailsTarget(null)
                    setDetailedInvoice(null)
                  }}
                >
                  Close
                </button>
              </div>
            </div>
          ) : (
            <p style={{ textAlign: 'center', margin: '20px 0' }}>Failed to load invoice details.</p>
          )}
        </FormModal>
      ) : null}
    </div>
  )
}
