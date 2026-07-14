import { useEffect, useMemo, useState } from 'react'
import { Plus, RefreshCw } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  createPurchaseOrder,
  deletePurchaseOrder,
  getPurchaseOrders,
} from '../../../api/businessApi'
import { updatePurchaseIndent } from '../../../api/purchaseIndentsApi'
import { showToast } from '../../../components/common/toast'
import FormModal from '../../../layouts/FormModal'
import { useAuth } from '../../../hooks/useAuth'
import { formatCurrency, formatDate, getToday, createId } from '../../../utils/helpers'
import { StatusBadge } from '../../../components/erp'
import PurchasesTable from './components/PurchasesTable'
import PurchaseForm from './components/PurchaseForm'
import './Purchases.css'

function toApiId(value, label) {
  const parsed = Number(value)

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${label} must be selected from live API records.`)
  }

  return parsed
}

export default function Purchases({
  products,
  suppliers,
}) {
  const location = useLocation()
  const navigate = useNavigate()
  const { hasPermission } = useAuth()
  const [purchaseOrders, setPurchaseOrders] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [viewTarget, setViewTarget] = useState(null)
  const [prefilledData, setPrefilledData] = useState(null)

  const canCreate = hasPermission('purchases', 'create')
  const canDelete = hasPermission('purchases', 'delete')

  useEffect(() => {
    if (location.state && location.state.prefilledIndent) {
      const indent = location.state.prefilledIndent
      const prefilled = {
        supplierId: '',
        orderDate: getToday(),
        expectedDate: '',
        notes: `Imported from Indent Ref: ${indent.indentNumber || indent.indentId}`,
        sourceIndentId: indent.indentId,
        lineItems: indent.items && indent.items.length > 0
          ? indent.items.map(item => ({
              id: createId('POL'),
              productId: String(item.productId),
              quantity: String(item.quantity),
              price: String(products?.find(p => String(p.id) === String(item.productId))?.price || ''),
            }))
          : [
              {
                id: createId('POL'),
                productId: String(indent.productId),
                quantity: String(indent.quantity),
                price: String(products?.find(p => String(p.id) === String(indent.productId))?.price || ''),
              }
            ]
      }
      setPrefilledData(prefilled)
      setIsFormOpen(true)

      // Clear the routing state so refreshing doesn't reopen modal
      navigate(location.pathname, { replace: true, state: {} })
    }
  }, [location, products, navigate])

  async function loadPurchaseOrders() {
    setIsLoading(true)
    setError('')

    const response = await getPurchaseOrders()

    if (!response.success) {
      setError(response.error || 'Unable to load purchase orders.')
      setPurchaseOrders([])
      setIsLoading(false)
      return
    }

    setPurchaseOrders(response.data ?? [])
    setIsLoading(false)
  }

  useEffect(() => {
    let isMounted = true

    async function load() {
      setIsLoading(true)
      setError('')

      const response = await getPurchaseOrders()

      if (!isMounted) {
        return
      }

      if (!response.success) {
        setError(response.error || 'Unable to load purchase orders.')
        setPurchaseOrders([])
      } else {
        setPurchaseOrders(response.data ?? [])
      }

      setIsLoading(false)
    }

    load()

    return () => {
      isMounted = false
    }
  }, [])

  const summary = useMemo(() => {
    const totalValue = purchaseOrders.reduce(
      (sum, purchase) => sum + Number(purchase.totalAmount || 0),
      0,
    )
    const received = purchaseOrders.filter((purchase) =>
      String(purchase.status).toLowerCase().includes('received'),
    ).length
    const open = purchaseOrders.length - received

    return {
      total: purchaseOrders.length,
      open,
      received,
      totalValue,
    }
  }, [purchaseOrders])

  async function handleSave(data) {
    setIsSaving(true)

    try {
      const supplierId = toApiId(data.supplierId, 'Supplier')

      for (const lineItem of data.lineItems) {
        const response = await createPurchaseOrder({
          supplierId,
          productId: toApiId(lineItem.productId, 'Product'),
          variantId: null,
          quantity: Number(lineItem.quantity),
          price: Number(lineItem.price),
          orderDate: data.orderDate,
          expectedDate: data.expectedDate || null,
          notes: data.notes.trim(),
        })

        if (!response.success) {
          throw new Error(response.error || 'Unable to create one of the purchase order lines.')
        }
      }

      if (prefilledData && prefilledData.sourceIndentId) {
        await updatePurchaseIndent(prefilledData.sourceIndentId, { status: 'Ordered' })
      }

      await loadPurchaseOrders()

      showToast({
        type: 'success',
        title: 'Purchase Orders',
        message: `${data.lineItems.length} purchase order line${data.lineItems.length === 1 ? '' : 's'} created.`,
      })
      setIsFormOpen(false)
      setPrefilledData(null)
    } catch (saveError) {
      showToast({
        type: 'error',
        title: 'Purchase Orders',
        message: saveError instanceof Error ? saveError.message : 'Unable to create purchase order.',
      })
    } finally {
      setIsSaving(false)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) {
      return
    }

    const previousOrders = purchaseOrders
    setPurchaseOrders((currentValue) =>
      currentValue.filter((purchase) => String(purchase.id) !== String(deleteTarget.id)),
    )
    setDeleteTarget(null)

    const response = await deletePurchaseOrder(deleteTarget.id)

    if (!response.success) {
      setPurchaseOrders(previousOrders)
      await loadPurchaseOrders()
      showToast({
        type: 'error',
        title: 'Purchase Orders',
        message: response.error || 'Unable to delete purchase order.',
      })
      return
    }

    showToast({
      type: 'success',
      title: 'Purchase Orders',
      message: 'Purchase order deleted successfully.',
    })
  }

  return (
    <div className="page purchases-page">
      <header className="purchases-page__compact-header" aria-label="Purchases summary">
        <div className="purchases-page__compact-main">
          <h1>Purchases</h1>
          <div className="purchases-page__metrics" aria-label="Purchase order metrics">
            <span className="purchases-page__metric purchases-page__metric--success">
              {summary.total} Orders
            </span>
            <span className="purchases-page__metric purchases-page__metric--warning">
              {summary.open} Open
            </span>
            <span className="purchases-page__metric purchases-page__metric--info">
              {summary.received} Received
            </span>
            <span className="purchases-page__metric purchases-page__metric--value">
              {formatCurrency(summary.totalValue)} Value
            </span>
          </div>
        </div>
        {canCreate ? (
          <button
            type="button"
            className="button button-primary"
            onClick={() => setIsFormOpen(true)}
          >
            <Plus size={16} />
            Add Purchase
          </button>
        ) : null}
      </header>

      {error ? (
        <div className="message-box message-box--error" role="alert">
          {error}
          <button
            type="button"
            className="button button-secondary"
            onClick={loadPurchaseOrders}
          >
            <RefreshCw size={16} />
            Retry
          </button>
        </div>
      ) : null}

      <PurchasesTable
        purchases={purchaseOrders}
        canDelete={canDelete}
        onDelete={setDeleteTarget}
        onView={setViewTarget}
        onRefresh={loadPurchaseOrders}
        loading={isLoading}
      />

      {isFormOpen ? (
        <FormModal
          title={null}
          className="edit-indent-modal"
          onClose={() => {
            setIsFormOpen(false)
            setPrefilledData(null)
          }}
        >
          <PurchaseForm
            suppliers={suppliers}
            products={products}
            initialData={prefilledData}
            onSubmit={handleSave}
            onCancel={() => {
              setIsFormOpen(false)
              setPrefilledData(null)
            }}
            isSubmitting={isSaving}
          />
        </FormModal>
      ) : null}

      {deleteTarget ? (
        <FormModal
          title="Delete Purchase Order"
          subtitle="This removes the purchase order from IMS."
          onClose={() => setDeleteTarget(null)}
        >
          <div className="purchase-form__delete-dialog">
            <p>
              Delete purchase order <strong>{deleteTarget.poNumber || deleteTarget.poId}</strong>?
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
          title="Purchase Order Details"
          subtitle={`Detailed view of ${viewTarget.poNumber || viewTarget.poId}`}
          onClose={() => setViewTarget(null)}
        >
          <div className="purchase-details">
            <div className="purchase-details__section">
              <div className="purchase-details__grid">
                <div className="purchase-details__item">
                  <span className="purchase-details__label">PO Number</span>
                  <span className="purchase-details__value"><strong>{viewTarget.poNumber || 'N/A'}</strong></span>
                </div>
                <div className="purchase-details__item">
                  <span className="purchase-details__label">Status</span>
                  <span className="purchase-details__value">
                    <StatusBadge type={viewTarget.status?.toLowerCase().includes('received') ? 'received' : 'ordered'}>
                      {viewTarget.status}
                    </StatusBadge>
                  </span>
                </div>
                <div className="purchase-details__item">
                  <span className="purchase-details__label">Supplier</span>
                  <span className="purchase-details__value">{viewTarget.supplierName || viewTarget.supplier || 'N/A'}</span>
                </div>
                <div className="purchase-details__item">
                  <span className="purchase-details__label">Product</span>
                  <span className="purchase-details__value">{viewTarget.productName || viewTarget.product || 'N/A'}</span>
                </div>
                <div className="purchase-details__item">
                  <span className="purchase-details__label">Order Date</span>
                  <span className="purchase-details__value">{formatDate(viewTarget.orderDate)}</span>
                </div>
                <div className="purchase-details__item">
                  <span className="purchase-details__label">Expected Date</span>
                  <span className="purchase-details__value">{viewTarget.expectedDate ? formatDate(viewTarget.expectedDate) : 'N/A'}</span>
                </div>
                <div className="purchase-details__item">
                  <span className="purchase-details__label">Quantity</span>
                  <span className="purchase-details__value">{viewTarget.quantity ?? viewTarget.totalQuantity ?? 0}</span>
                </div>
                <div className="purchase-details__item">
                  <span className="purchase-details__label">Unit Price</span>
                  <span className="purchase-details__value">{formatCurrency(viewTarget.price)}</span>
                </div>
                <div className="purchase-details__item purchase-details__item--full">
                  <span className="purchase-details__label">Total Amount</span>
                  <span className="purchase-details__value purchase-details__value--total">
                    {formatCurrency(viewTarget.totalAmount || (Number(viewTarget.quantity || 0) * Number(viewTarget.price || 0)))}
                  </span>
                </div>
                {viewTarget.notes && (
                  <div className="purchase-details__item purchase-details__item--full">
                    <span className="purchase-details__label">Notes</span>
                    <span className="purchase-details__value purchase-details__value--notes">{viewTarget.notes}</span>
                  </div>
                )}
              </div>
            </div>
            <div className="button-row purchase-details__footer">
              <button type="button" className="button button-primary" onClick={() => setViewTarget(null)}>
                Close
              </button>
            </div>
          </div>
        </FormModal>
      ) : null}
    </div>
  )
}
