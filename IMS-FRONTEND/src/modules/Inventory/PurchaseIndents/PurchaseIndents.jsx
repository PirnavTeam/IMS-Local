import { useEffect, useMemo, useState } from 'react'
import { Plus, RefreshCw, ShoppingCart } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import {
  createPurchaseIndent,
  deletePurchaseIndent,
  getPurchaseIndents,
  updatePurchaseIndent,
} from '../../../api/purchaseIndentsApi'
import { showToast } from '../../../components/common/toast'
import FormModal from '../../../layouts/FormModal'
import { useAuth } from '../../../hooks/useAuth'
import { formatDate } from '../../../utils/helpers'
import { StatusBadge } from '../../../components/erp'
import PurchaseIndentsHeader from './components/PurchaseIndentsHeader'
import PurchaseIndentsTable from './components/PurchaseIndentsTable'
import PurchaseIndentForm from './components/PurchaseIndentForm'
import './PurchaseIndents.css'

function toApiId(value, label) {
  const parsed = Number(value)

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${label} must be selected from live API records.`)
  }

  return parsed
}

export default function PurchaseIndentsScreen({
  products,
}) {
  const navigate = useNavigate()
  const { hasPermission } = useAuth()
  const [indents, setIndents] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState('')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [editTarget, setEditTarget] = useState(null)
  const [viewTarget, setViewTarget] = useState(null)
  const [selectedIndentIds, setSelectedIndentIds] = useState([])
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false)

  const canCreate = hasPermission('purchaseIndents', 'create')
  const canDelete = hasPermission('purchaseIndents', 'delete')

  const selectedIndents = useMemo(() => {
    const selectedIdSet = new Set(selectedIndentIds.map(String))

return indents.filter((indent) =>
    selectedIdSet.has(String(indent.purchaseIndentId))
)
  }, [indents, selectedIndentIds])

  useEffect(() => {
    const visibleIdSet = new Set(
    indents.map((indent) => String(indent.purchaseIndentId))
)
    setSelectedIndentIds((currentValue) => currentValue.filter((id) => visibleIdSet.has(String(id))))
  }, [indents])

  const nextIndentNumber = useMemo(() => {
    const nextId = indents.length > 0 ? Math.max(...indents.map(x => Number(x.purchaseIndentId || 0))) + 1 : 1
    const today = new Date().toISOString().slice(0, 10).replaceAll('-', '')
    return `IND-${today}-${String(nextId).padStart(3, '0')}`
  }, [indents])

 async function loadIndents() {
  setIsLoading(true)
  setError('')

  try {
    const response = await getPurchaseIndents(1, 10)

    if (!response.success) {
      setError(response.error || 'Unable to load Purchase Indents.')
      setIndents([])
      return
    }

    console.log("FULL RESPONSE =", response)

console.log("RESPONSE.DATA =", response.data)

setIndents(response.data || [])
  } catch (error) {
    setError('Unable to load Purchase Indents.')
    setIndents([])
  } finally {
    setIsLoading(false)
  }
}

  useEffect(() => {
  loadIndents()
}, [])

  const summary = useMemo(() => {
    const safeIndents = Array.isArray(indents) ? indents : []
    console.log("TABLE DATA =", safeIndents)
    const totalQty = safeIndents.reduce(
  (sum, ind) => sum + Number(ind?.totalQuantity || 0),
  0,
)
    const approved = safeIndents.filter((ind) =>
      String(ind?.status || '').toLowerCase().includes('approved'),
    ).length
    const pending = safeIndents.filter((ind) =>
      String(ind?.status || '').toLowerCase().includes('pending'),
    ).length

    return {
      total: safeIndents.length,
      pending,
      approved,
      totalQty,
    }
  }, [indents])

  async function handleSave(data) {
    setIsSaving(true)

    try {
      // Validate line items
      for (const lineItem of data.lineItems) {
        toApiId(lineItem.productId, 'Product')
      }


      const payload = {
  indentDate: data.indentDate,
  priority: data.priority,
  status: data.status,
  notes: data.notes.trim(),
  productId: toApiId(data.lineItems[0]?.productId, 'Product'),
  quantity: data.lineItems.reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0
  ),
  items: data.lineItems.map(item => ({
    productId: Number(item.productId),
    productName:
      products?.find(p => String(p.id) === String(item.productId))?.name ||
      'Unknown Product',
    quantity: Number(item.quantity),
  })),
}

if (editTarget) {
  const targetId = editTarget.purchaseIndentId || editTarget.indentId

  const response = await updatePurchaseIndent(targetId, payload)

  if (!response.success) {
    throw new Error(response.error || 'Unable to update Purchase Indent.')
  }

  await loadIndents()

  showToast({
    type: 'success',
    title: 'Purchase Indents',
    message: 'Purchase Indent updated successfully.',
  })
} else {
  const response = await createPurchaseIndent(payload)

  if (!response.success) {
    throw new Error(response.error || 'Unable to create Purchase Indent.')
  }

  await loadIndents()

  showToast({
    type: 'success',
    title: 'Purchase Indents',
    message: 'Purchase Indent created successfully.',
  })
}

      setIsFormOpen(false)
      setEditTarget(null)
    } catch (saveError) {
      showToast({
        type: 'error',
        title: 'Purchase Indents',
        message: saveError instanceof Error ? saveError.message : (editTarget ? 'Unable to update purchase indent.' : 'Unable to create purchase indent.'),
      })
    } finally {
      setIsSaving(false)
    }
  }

  async function confirmDelete() {
  if (!deleteTarget) {
    return
  }

  setIsDeleting(true)

  try {
    const targetId =
      deleteTarget.purchaseIndentId || deleteTarget.indentId

    const response = await deletePurchaseIndent(targetId)

    if (!response.success) {
      throw new Error(
        response.error || 'Unable to delete Purchase Indent.'
      )
    }

    await loadIndents()

    showToast({
      type: 'success',
      title: 'Purchase Indents',
      message: 'Purchase Indent deleted successfully.',
    })

    setDeleteTarget(null)
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Purchase Indents',
      message:
        error instanceof Error
          ? error.message
          : 'Unable to delete Purchase Indent.',
    })
  } finally {
    setIsDeleting(false)
  }
}

  async function handleBulkDelete() {
  setIsDeleting(true)

  try {
    for (const id of selectedIndentIds) {
      const response = await deletePurchaseIndent(id)

      if (!response.success) {
        throw new Error(
          response.error || `Unable to delete Purchase Indent ${id}.`
        )
      }
    }

    await loadIndents()

    showToast({
      type: 'success',
      title: 'Purchase Indents',
      message: `${selectedIndentIds.length} Purchase Indent(s) deleted successfully.`,
    })

    setSelectedIndentIds([])
    setShowBulkDeleteConfirm(false)
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Purchase Indents',
      message:
        error instanceof Error
          ? error.message
          : 'Unable to delete Purchase Indents.',
    })
  } finally {
    setIsDeleting(false)
  }
}

  return (
    <div className="page purchases-page">
      <header className="purchases-page__compact-header" aria-label="Purchase indents summary">
        <div className="purchases-page__compact-main">
          <h1>Purchase Indents</h1>
          <div className="purchases-page__metrics" aria-label="Purchase indent metrics">
            <span className="purchases-page__metric purchases-page__metric--success">
              {summary.total} Indents
            </span>
            <span className="purchases-page__metric purchases-page__metric--warning">
              {summary.pending} Pending
            </span>
            <span className="purchases-page__metric purchases-page__metric--info">
              {summary.approved} Approved
            </span>
            <span className="purchases-page__metric purchases-page__metric--value">
              {summary.totalQty} Items Requested
            </span>
          </div>
        </div>
        {canCreate ? (
          <button
            type="button"
            className="button button-primary"
            onClick={() => navigate('/inventory/purchase-indents/create')}
          >
            <Plus size={16} />
            Create Purchase Indent
          </button>
        ) : null}
      </header>

      {error ? (
        <div className="message-box message-box--error" role="alert">
          {error}
          <button
            type="button"
            className="button button-secondary"
            onClick={loadIndents}
          >
            <RefreshCw size={16} />
            Retry
          </button>
        </div>
      ) : null}

      <PurchaseIndentsTable
        indents={indents}
        products={products}
        canDelete={canDelete}
        onDelete={setDeleteTarget}
        onView={setViewTarget}
        onRefresh={loadIndents}
        loading={isLoading}
        selectedIndentIds={selectedIndentIds}
        onSelectionChange={setSelectedIndentIds}
        onBulkExport={() => exportPurchaseIndentsCsv(selectedIndents)}
        onBulkPrint={() => printPurchaseIndents(selectedIndents)}
        onBulkMail={() => mailPurchaseIndents(selectedIndents)}
        onBulkDelete={() => setShowBulkDeleteConfirm(true)}
        onClearSelection={() => setSelectedIndentIds([])}
        onEdit={(indent) => {
          setEditTarget(indent)
          setIsFormOpen(true)
        }}
        onMail={(indent) => mailPurchaseIndents([indent])}
        onPdf={(indent) => printSingleIndentPdf(indent)}
      />

      {isFormOpen ? (
        <FormModal
          title={null}
          className="edit-indent-modal"
          onClose={() => {
            setIsFormOpen(false)
            setEditTarget(null)
          }}
        >
          <PurchaseIndentForm
            products={products}
            nextIndentNumber={nextIndentNumber}
            onSubmit={handleSave}
            onCancel={() => {
              setIsFormOpen(false)
              setEditTarget(null)
            }}
            isSubmitting={isSaving}
            initialValues={editTarget}
          />
        </FormModal>
      ) : null}

      {deleteTarget ? (
        <FormModal
          title="Delete Purchase Indent"
          subtitle="This removes the purchase indent request from IMS."
          onClose={() => setDeleteTarget(null)}
        >
          <div className="purchase-form__delete-dialog">
            <p>
              Delete purchase indent <strong>{deleteTarget.indentNumber || deleteTarget.indentId}</strong>?
              This action cannot be undone.
            </p>
            <div className="button-row">
              <button type="button" className="button button-danger" onClick={confirmDelete}>
                Delete
              </button>
              <button type="button" className="button" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
            </div>
          </div>
        </FormModal>
      ) : null}

      {viewTarget ? (
        <FormModal
          title="Purchase Indent Details"
          subtitle={`Detailed view of ${viewTarget.indentNumber || viewTarget.indentId}`}
          onClose={() => setViewTarget(null)}
        >
          <div className="purchase-details">
            {/* Section 1: Details Card */}
            <div className="purchase-details__card">
              <div className="purchase-details__grid">
                {/* Indent Number */}
                <div className="purchase-details__item">
                  <span className="purchase-details__label">Indent Number</span>
                  <span className="purchase-details__value">{viewTarget.indentNumber || viewTarget.indentId || '—'}</span>
                </div>

                {/* Status */}
                <div className="purchase-details__item">
                  <span className="purchase-details__label">Status</span>
                  <span className="purchase-details__value">
                    {(() => {
                      const rawStatus = viewTarget.status || 'Pending'
                      const normalized = rawStatus.toLowerCase()
                      let badgeStatus = 'warning'
                      if (normalized.includes('approved')) {
                        badgeStatus = 'success'
                      } else if (normalized.includes('rejected')) {
                        badgeStatus = 'failed'
                      }
                      return (
                        <StatusBadge status={badgeStatus}>
                          {rawStatus}
                        </StatusBadge>
                      )
                    })()}
                  </span>
                </div>

                {/* Request Date */}
                <div className="purchase-details__item">
                  <span className="purchase-details__label">Request Date</span>
                  <span className="purchase-details__value">
                    {viewTarget.indentDate ? formatDate(viewTarget.indentDate) : '—'}
                  </span>
                </div>

                {/* Priority */}
                <div className="purchase-details__item">
                  <span className="purchase-details__label">Priority</span>
                  <span className="purchase-details__value">
                    <span className={`badge badge--priority-${String(viewTarget.priority || 'medium').toLowerCase()}`}>
                      {viewTarget.priority || 'Medium'}
                    </span>
                  </span>
                </div>

                {/* Requested By */}
                <div className="purchase-details__item">
                  <span className="purchase-details__label">Requested By</span>
                  <span className="purchase-details__value">{viewTarget.createdBy || 'Admin'}</span>
                </div>

                {/* Notes */}
                {viewTarget.notes ? (
                  <div className="purchase-details__item" style={{ gridColumn: '1 / -1' }}>
                    <span className="purchase-details__label">Notes</span>
                    <span className="purchase-details__value" style={{ fontWeight: 'normal', whiteSpace: 'pre-wrap' }}>
                      {viewTarget.notes}
                    </span>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Section 2: Requisition Lines */}
            <h3 className="purchase-details__section-title">Requisition Lines</h3>
            <div className="purchase-details__table-wrapper">
              <table className="purchase-details__table">
                <thead>
                  <tr>
                    <th style={{ width: '70%' }}>Product</th>
                    <th style={{ width: '30%', textAlign: 'right' }}>Qty Requested</th>
                  </tr>
                </thead>
                <tbody>
                  {viewTarget.items && viewTarget.items.length > 0 ? (
                    viewTarget.items.map((item, idx) => (
                      <tr key={idx}>
                        <td>{item.productName || `Product ${item.productId}` || '—'}</td>
                        <td style={{ textAlign: 'right', fontWeight: '600' }}>{item.quantity ?? '—'}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td>{viewTarget.productName || (viewTarget.productId ? `Product ${viewTarget.productId}` : '—')}</td>
                      <td style={{ textAlign: 'right', fontWeight: '600' }}>{viewTarget.quantity ?? 0}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer with action buttons */}
            <div className="purchase-details__footer">
              {viewTarget.status?.toLowerCase().includes('approved') ? (
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => {
                    navigate('/inventory/purchase-orders', { state: { prefilledIndent: viewTarget } })
                    setViewTarget(null)
                  }}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  <ShoppingCart size={16} />
                  Convert to Purchase Order
                </button>
              ) : null}
              <button type="button" className="button" onClick={() => setViewTarget(null)}>
                Close
              </button>
            </div>
          </div>
        </FormModal>
      ) : null}

      {showBulkDeleteConfirm ? (
        <FormModal
          title="Delete Selected Purchase Indents"
          subtitle="This removes the selected purchase indent requests from IMS."
          onClose={() => setShowBulkDeleteConfirm(false)}
        >
          <div className="purchase-form__delete-dialog">
            <p>
              Delete <strong>{selectedIndentIds.length}</strong> selected purchase indents?
              This action cannot be undone.
            </p>
            <div className="button-row">
              <button type="button" className="button button-danger" onClick={handleBulkDelete} disabled={isDeleting}>
                Delete
              </button>
              <button type="button" className="button" onClick={() => setShowBulkDeleteConfirm(false)} disabled={isDeleting}>
                Cancel
              </button>
            </div>
          </div>
        </FormModal>
      ) : null}
    </div>
  )
}

function exportPurchaseIndentsCsv(rows) {
  const headers = ['Indent Number', 'Product', 'Priority', 'Request Date', 'Quantity', 'Status', 'Requested By']
  const csvRows = rows.map((row) => [
    row.indentNumber || row.indentId || '',
    row.items && row.items.length > 0 
      ? row.items.map(item => item.productName || `Product ${item.productId}`).join('; ')
      : row.productName || 'N/A',
    row.priority || 'Medium',
    row.indentDate ? formatDate(row.indentDate) : '',
    row.quantity ?? 0,
    row.status || 'Pending',
    row.createdBy || 'Admin'
  ])
  
  const csv = [headers, ...csvRows]
    .map((row) => row.map(val => {
      const stringVal = String(val ?? '');
      if (stringVal.includes(',') || stringVal.includes('"') || stringVal.includes('\n')) {
        return `"${stringVal.replace(/"/g, '""')}"`;
      }
      return stringVal;
    }).join(','))
    .join('\n')

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `purchase-indents-export-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

function printPurchaseIndents(rows) {
  const title = 'Selected Purchase Indents'
  const headers = ['Indent Number', 'Product', 'Priority', 'Request Date', 'Quantity', 'Status', 'Requested By']
  const tableHeaders = headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')
  const tableRows = rows.map(row => `
    <tr>
      <td>${escapeHtml(row.indentNumber || row.indentId || '')}</td>
      <td>${escapeHtml(
        row.items && row.items.length > 0 
          ? row.items.map(item => item.productName || `Product ${item.productId}`).join('; ')
          : row.productName || 'N/A'
      )}</td>
      <td>${escapeHtml(row.priority || 'Medium')}</td>
      <td>${escapeHtml(row.indentDate ? formatDate(row.indentDate) : '')}</td>
      <td>${escapeHtml(String(row.quantity ?? 0))}</td>
      <td>${escapeHtml(row.status || 'Pending')}</td>
      <td>${escapeHtml(row.createdBy || 'Admin')}</td>
    </tr>
  `).join('')

  const printWindow = window.open('', '_blank')
  if (!printWindow) return

  printWindow.document.write(`<!doctype html><html><head><title>${title}</title><style>
    body { margin: 28px; color: #111827; font: 13px Arial, sans-serif; }
    h1 { margin: 0 0 16px; font-size: 20px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 8px 10px; border: 1px solid #dbe4f0; text-align: left; vertical-align: top; }
    th { background: #f8fafc; color: #475569; font-size: 12px; }
  </style></head><body>
    <h1>${title}</h1>
    <table>
      <thead><tr>${tableHeaders}</tr></thead>
      <tbody>${tableRows}</tbody>
    </table>
  </body></html>`)
  printWindow.document.close()
  printWindow.focus()
  printWindow.print()
}

function escapeHtml(string) {
  return String(string ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

function mailPurchaseIndents(rows) {
  const subject = encodeURIComponent(`Purchase Indents Report - ${new Date().toISOString().slice(0, 10)}`)
  const body = encodeURIComponent(
    `Here is the list of selected Purchase Indents:\n\n` +
    rows.map(row => {
      const indentNum = row.indentNumber || row.indentId || '';
      const product = row.items && row.items.length > 0 
        ? row.items.map(item => item.productName || `Product ${item.productId}`).join(', ')
        : row.productName || 'N/A';
      const qty = row.quantity ?? 0;
      const status = row.status || 'Pending';
      return `- Indent: ${indentNum} | Product: ${product} | Qty: ${qty} | Status: ${status}`;
    }).join('\n')
  )
  window.location.href = `mailto:?subject=${subject}&body=${body}`
}

function printSingleIndentPdf(indent) {
  const title = `Purchase Indent - ${indent.indentNumber || indent.indentId}`
  
  const linesHtml = indent.items && indent.items.length > 0
    ? indent.items.map(item => `
        <tr>
          <td>${escapeHtml(item.productName || `Product ${item.productId}`)}</td>
          <td style="text-align: right; font-weight: 600;">${escapeHtml(String(item.quantity))}</td>
        </tr>
      `).join('')
    : `
        <tr>
          <td>${escapeHtml(indent.productName || `Product ${indent.productId}`)}</td>
          <td style="text-align: right; font-weight: 600;">${escapeHtml(String(indent.quantity || 0))}</td>
        </tr>
      `

  const printWindow = window.open('', '_blank')
  if (!printWindow) return

  printWindow.document.write(`<!doctype html><html><head><title>${title}</title><style>
    body { margin: 36px; color: #111827; font: 13px Arial, sans-serif; line-height: 1.5; }
    .header { margin-bottom: 24px; border-bottom: 2px solid #059669; padding-bottom: 12px; }
    .header h1 { margin: 0; font-size: 24px; color: #059669; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; margin-bottom: 24px; }
    .grid-item { font-size: 13px; }
    .grid-item strong { display: block; color: #475569; font-size: 11px; text-transform: uppercase; margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    th, td { padding: 10px 12px; border: 1px solid #dbe4f0; text-align: left; }
    th { background: #f8fafc; color: #475569; font-size: 12px; font-weight: 700; }
    .notes { margin-top: 24px; padding: 12px; background: #f8fafc; border-left: 3px solid #059669; border-radius: 4px; }
  </style></head><body>
    <div class="header">
      <h1>Purchase Indent Requisition</h1>
      <p style="margin: 4px 0 0; color: #64748b;">IMS Inventory Management System</p>
    </div>
    <div class="grid">
      <div class="grid-item">
        <strong>Indent Number</strong>
        ${escapeHtml(indent.indentNumber || indent.indentId)}
      </div>
      <div class="grid-item">
        <strong>Status</strong>
        ${escapeHtml(indent.status || 'Pending')}
      </div>
      <div class="grid-item">
        <strong>Request Date</strong>
        ${escapeHtml(indent.indentDate ? formatDate(indent.indentDate) : '')}
      </div>
      <div class="grid-item">
        <strong>Priority</strong>
        ${escapeHtml(indent.priority || 'Medium')}
      </div>
      <div class="grid-item">
        <strong>Requested By</strong>
        ${escapeHtml(indent.createdBy || 'Admin')}
      </div>
    </div>
    
    <h2>Requisition Line Items</h2>
    <table>
      <thead>
        <tr>
          <th>Product Name</th>
          <th style="text-align: right; width: 120px;">Qty Requested</th>
        </tr>
      </thead>
      <tbody>
        ${linesHtml}
      </tbody>
    </table>

    ${indent.notes ? `
      <div class="notes">
        <strong style="display: block; font-size: 11px; text-transform: uppercase; color: #475569; margin-bottom: 4px;">Notes</strong>
        ${escapeHtml(indent.notes)}
      </div>
    ` : ''}
  </body></html>`)
  printWindow.document.close()
  printWindow.focus()
  printWindow.print()
}

