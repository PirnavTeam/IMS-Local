import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Archive,
  LoaderCircle,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { showToast } from '../../components/common/toast'
import StateBlock from '../../components/common/StateBlock'
import FormModal from '../../layouts/FormModal'
import {
  cleanupSupplierTempDocuments,
  createSupplier,
  deleteSupplier,
  getSupplierById,
  getSuppliers,
  restoreSupplier,
  updateSupplier,
} from '../../api/suppliersApi'
import { getCategories } from '../../api/productApi'
import SuppliersTable from './components/SuppliersTable'
import SupplierDetailsPage from './components/SupplierDetailsPage'
import SupplierForm from './components/SupplierForm'
import { normalizeStatusValue } from './supplierFormatters'
import './Suppliers.css'

const STATUS_FILTERS = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'pending', label: 'Pending' },
  { value: 'archived', label: 'Archived' },
]

function getSupplierDeleteError(error) {
  const message = String(error || '').trim()

  if (/archiv/i.test(message)) {
    return message
  }

  if (/product|purchase|receipt|payment|constraint|foreign key|conflict/i.test(message)) {
    return 'Supplier has transaction history and will be archived instead of removed.'
  }

  return message || 'Supplier archive failed.'
}

function getSupplierDeleteApiError(response) {
  const status = Number(response?.status || 0)
  const message = String(response?.error || response?.message || '').trim()

  if (status === 0) return message || 'Network connection lost. Supplier was not archived.'
  if (status === 401) return 'Your session has expired. Please sign in again.'
  if (status === 403) return 'You do not have permission to delete suppliers.'
  if (status === 404) return 'Supplier record was already removed or archived. Refreshing the list.'
  if (status >= 500) return message || 'Supplier archive failed. Please try again or contact support if the problem continues.'

  return getSupplierDeleteError(message)
}

function getSupplierApiError(response, fallback) {
  const status = Number(response?.status || 0)
  const message = String(response?.error || response?.message || '').trim()

  if (status === 0) return message || 'Network connection lost. Check the backend connection and try again.'
  if (status === 400) return message || 'Review the supplier form and correct the highlighted fields.'
  if (status === 401) return 'Your session has expired. Please sign in again.'
  if (status === 403) return 'You do not have permission to complete this supplier action.'
  if (status === 404) return 'Supplier record was not found. Refresh the list and try again.'
  if (status === 409) return message || 'Supplier conflicts with an existing record.'
  if (status >= 500) {
    if (/status/i.test(message)) return 'Unable to update supplier status. Please select Active, Blocked, Inactive, or Pending.'
    return 'Supplier update failed. Please try again or contact support if the problem continues.'
  }
  if (/exception|stack|sql|mysql|inner/i.test(message)) return fallback

  return message || fallback
}

function useDebouncedValue(value, delay = 300) {
  const [debouncedValue, setDebouncedValue] = useState(value)

  useEffect(() => {
    const timeoutId = window.setTimeout(() => setDebouncedValue(value), delay)
    return () => window.clearTimeout(timeoutId)
  }, [delay, value])

  return debouncedValue
}

function buildSupplierProfile(supplier) {
  const id = String(supplier.id || supplier.supplierId || '')

  return {
    ...supplier,
    id,
    supplierCode: supplier.supplierCode || supplier.code || '',
    companyName: supplier.companyName || supplier.company || '',
    gstNumber: supplier.gstNumber || supplier.gst || '',
    panNumber: supplier.panNumber || supplier.pan || '',
    category: supplier.category || '',
    status: normalizeStatusValue(supplier.status),
    totalPurchaseAmount: supplier.totalPurchaseAmount ?? supplier.totalPurchases ?? null,
    outstandingPayable: supplier.outstandingPayable ?? supplier.outstandingAmount ?? null,
    lastPurchaseDate: supplier.lastPurchaseDate || null,
    contacts: Array.isArray(supplier.contacts) ? supplier.contacts : [],
    addresses: Array.isArray(supplier.addresses) ? supplier.addresses : [],
    bankAccounts: Array.isArray(supplier.bankAccounts) ? supplier.bankAccounts : [],
    documents: Array.isArray(supplier.documents) ? supplier.documents : [],
    performance: supplier.performance || null,
  }
}

export default function Suppliers({
  purchases = [],
  supplierPayments = [],
}) {
  const { hasPermission } = useAuth()

  const [suppliers, setSuppliers] = useState([])
  const [editingSupplier, setEditingSupplier] = useState(null)
  const [detailsSupplier, setDetailsSupplier] = useState(null)
  const [detailsInitialTab, setDetailsInitialTab] = useState('overview')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [bulkArchiveTarget, setBulkArchiveTarget] = useState(null)
  const [message, setMessage] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [loadingSupplierId, setLoadingSupplierId] = useState('')
  const [archivedSupplierIds, setArchivedSupplierIds] = useState([])
  const [supplierCategories, setSupplierCategories] = useState([])
  const [filters, setFilters] = useState({ search: '', status: '', category: '' })
  const listRequestRef = useRef(0)
  const detailRequestRef = useRef(0)
  const debouncedSearch = useDebouncedValue(filters.search, 300)

  const canCreate = hasPermission('suppliers', 'create')
  const canEdit = hasPermission('suppliers', 'edit')
  const canDelete = hasPermission('suppliers', 'delete')

  const notify = useCallback((result) => {
    showToast({
      type: result.success ? 'success' : 'error',
      title: 'Suppliers',
      message: result.message,
      action: result.action,
    })
  }, [])

  const loadSuppliers = useCallback(async () => {
    const requestId = listRequestRef.current + 1
    listRequestRef.current = requestId
    setIsLoading(true)

    try {
      const response = await getSuppliers()

      if (requestId !== listRequestRef.current) {
        return
      }

      if (!response.success) {
        throw new Error(getSupplierApiError(response, 'Suppliers could not be loaded from the IMS API.'))
      }

      setSuppliers(Array.isArray(response.data) ? response.data : [])
      setMessage(null)
    } catch (error) {
      const nextMessage = {
        success: false,
        message: error instanceof Error ? error.message : 'Suppliers could not be loaded from the IMS API.',
      }
      setMessage(nextMessage)
      notify(nextMessage)
    } finally {
      if (requestId === listRequestRef.current) {
        setIsLoading(false)
      }
    }
  }, [notify])

  const loadSupplierCategories = useCallback(async () => {
    const response = await getCategories()

    if (response.success) {
      setSupplierCategories(
        (Array.isArray(response.data) ? response.data : [])
          .map((category) => category.name || category.label)
          .filter(Boolean),
      )
    }
  }, [])

  useEffect(() => {
    queueMicrotask(() => {
      loadSuppliers()
      loadSupplierCategories()
    })
  }, [loadSupplierCategories, loadSuppliers])

  const supplierProfiles = useMemo(
    () => suppliers.map((supplier, index) => buildSupplierProfile(supplier, index)),
    [suppliers],
  )

  const categoryOptions = useMemo(() => {
    const categories = [
      ...new Set([
        ...supplierCategories,
        ...supplierProfiles.map((supplier) => supplier.category).filter(Boolean),
      ]),
    ].sort((firstCategory, secondCategory) => firstCategory.localeCompare(secondCategory))
    return [{ value: '', label: 'All categories' }, ...categories.map((category) => ({ value: category, label: category }))]
  }, [supplierCategories, supplierProfiles])
  const formCategoryOptions = useMemo(
    () => categoryOptions.filter((option) => option.value),
    [categoryOptions],
  )

  const filteredSuppliers = useMemo(() => {
    const search = debouncedSearch.trim().toLowerCase()

    return supplierProfiles.filter((supplier) => {
      const isArchived = Boolean(supplier.isDeleted)

      if (!filters.status && isArchived) {
        return false
      }
      if (filters.status === 'archived' && !isArchived) {
        return false
      }
      if (filters.status && filters.status !== 'archived' && normalizeStatusValue(supplier.status) !== filters.status) {
        return false
      }
      if (filters.category && supplier.category !== filters.category) {
        return false
      }
      if (!search) {
        return true
      }
      return [
        supplier.name,
        supplier.supplierCode,
        supplier.companyName,
        supplier.category,
        supplier.gstNumber,
        supplier.panNumber,
        supplier.phone,
        supplier.email,
      ].join(' ').toLowerCase().includes(search)
    })
  }, [debouncedSearch, filters, supplierProfiles])

  const summary = useMemo(() => {
    const currentSuppliers = supplierProfiles.filter((supplier) => !supplier.isDeleted)
    const active = currentSuppliers.filter((supplier) => normalizeStatusValue(supplier.status) === 'active').length
    const blocked = currentSuppliers.filter((supplier) => normalizeStatusValue(supplier.status) === 'blocked').length
    const vendorsWithPendingPayments = currentSuppliers.filter((supplier) => Number(supplier.outstandingPayable || 0) > 0).length

    return {
      total: currentSuppliers.length,
      active,
      blocked,
      vendorsWithPendingPayments,
    }
  }, [supplierProfiles])

  const selectedSupplier = editingSupplier || detailsSupplier
  const selectedPurchases = selectedSupplier
    ? purchases.filter((item) => String(item.supplierId) === String(selectedSupplier.id))
    : []
  const selectedPayments = selectedSupplier
    ? supplierPayments.filter((item) => String(item.supplierId) === String(selectedSupplier.id))
    : []

  async function loadSupplierDetail(supplier) {
    const supplierId = supplier?.id || supplier?.supplierId

    if (!supplierId) {
      return supplier
    }

    const requestId = detailRequestRef.current + 1
    detailRequestRef.current = requestId
    setLoadingSupplierId(String(supplierId))

    try {
      const response = await getSupplierById(supplierId)

      if (requestId !== detailRequestRef.current) {
        return null
      }

      if (!response.success) {
        throw new Error(getSupplierApiError(response, 'Supplier details could not be loaded.'))
      }

      return buildSupplierProfile(response.data, 0)
    } catch (error) {
      const nextMessage = {
        success: false,
        message: error instanceof Error ? error.message : 'Supplier details could not be loaded.',
      }
      setMessage(nextMessage)
      notify(nextMessage)
      return null
    } finally {
      if (requestId === detailRequestRef.current) {
        setLoadingSupplierId('')
      }
    }
  }

  async function openSupplierDetails(supplier, tab = 'overview') {
    setDetailsInitialTab(tab)
    const detailedSupplier = await loadSupplierDetail(supplier)
    if (detailedSupplier) {
      setDetailsSupplier(detailedSupplier)
    }
  }

  function handleSupplierDocumentsChange(nextDocuments) {
    setDetailsSupplier((currentValue) => (
      currentValue
        ? { ...currentValue, documents: nextDocuments }
        : currentValue
    ))
    setSuppliers((currentValue) => currentValue.map((supplier) => {
      const supplierId = String(supplier.id || supplier.supplierId || '')
      const selectedSupplierId = String(detailsSupplier?.id || detailsSupplier?.supplierId || '')

      return supplierId && supplierId === selectedSupplierId
        ? { ...supplier, documents: nextDocuments }
        : supplier
    }))
  }

  function handleOpenCreate() {
    setEditingSupplier(null)
    setIsFormOpen(true)
  }

  async function handleEdit(supplier) {
    const detailedSupplier = await loadSupplierDetail(supplier)
    if (detailedSupplier) {
      setEditingSupplier(detailedSupplier)
      setIsFormOpen(true)
    }
  }

  async function handleCloseForm() {
    if (isSaving) {
      return
    }
    const supplierId = editingSupplier?.id || editingSupplier?.supplierId
    if (supplierId) {
      await cleanupSupplierTempDocuments(supplierId)
      await loadSuppliers()
    }
    setEditingSupplier(null)
    setIsFormOpen(false)
  }

  async function handleSave(values) {
    if (isSaving) {
      return
    }

    setIsSaving(true)

    try {
      const response = editingSupplier?.id
        ? await updateSupplier(editingSupplier.id, values)
        : await createSupplier(values)

      const result = response.success
        ? {
            success: true,
            message: editingSupplier
              ? 'Supplier updated successfully.'
              : 'Supplier added successfully.',
          }
        : { success: false, message: getSupplierApiError(response, 'Supplier save failed.') }

      setMessage(result)
      notify(result)

      if (response.success) {
        await loadSuppliers()
        setEditingSupplier(null)
        setIsFormOpen(false)
      }
    } catch (error) {
      const result = {
        success: false,
        message: error instanceof Error ? error.message : 'Supplier save failed.',
      }
      setMessage(result)
      notify(result)
    } finally {
      setIsSaving(false)
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget?.id) {
      return
    }

    const supplierToDelete = deleteTarget
    setIsDeleting(true)

    try {
      const response = await deleteSupplier(supplierToDelete.id)
      const nextMessage = response.success
        ? {
            success: true,
            message: 'Supplier archived successfully.',
            action: {
              label: 'Undo archive',
              onClick: () => handleRestoreSupplier(supplierToDelete),
            },
          }
        : { success: false, message: getSupplierDeleteApiError(response) }

      setMessage(nextMessage)
      notify(nextMessage)

      if (response.success) {
        setArchivedSupplierIds((currentValue) => [...new Set([...currentValue, String(supplierToDelete.id)])])
        setDeleteTarget(null)
        window.setTimeout(() => {
          setSuppliers((currentValue) => currentValue.filter((supplier) => String(supplier.id || supplier.supplierId) !== String(supplierToDelete.id)))
          setArchivedSupplierIds((currentValue) => currentValue.filter((id) => id !== String(supplierToDelete.id)))
          loadSuppliers()
        }, 180)
        if (editingSupplier?.id === supplierToDelete.id) {
          setEditingSupplier(null)
          setIsFormOpen(false)
        }
      }
    } catch (error) {
      const nextMessage = {
        success: false,
        message: getSupplierDeleteError(error instanceof Error ? error.message : ''),
      }
      setMessage(nextMessage)
      notify(nextMessage)
    } finally {
      setIsDeleting(false)
    }
  }

  function handleBulkArchiveRequest(selectedSuppliers, onComplete) {
    if (!Array.isArray(selectedSuppliers) || selectedSuppliers.length === 0) {
      return
    }

    setBulkArchiveTarget({ suppliers: selectedSuppliers, onComplete })
  }

  async function handleConfirmBulkArchive() {
    if (!bulkArchiveTarget?.suppliers?.length) {
      return
    }

    const suppliersToArchive = bulkArchiveTarget.suppliers
    setIsDeleting(true)

    try {
      for (const supplier of suppliersToArchive) {
        const supplierId = supplier.id || supplier.supplierId

        if (!supplierId) {
          throw new Error(`Supplier identifier is missing for ${supplier.name || 'one selected supplier'}.`)
        }

        const response = await deleteSupplier(supplierId)

        if (!response.success) {
          throw new Error(getSupplierDeleteApiError(response))
        }
      }

      const nextMessage = {
        success: true,
        message: `${suppliersToArchive.length} supplier${suppliersToArchive.length === 1 ? '' : 's'} archived successfully.`,
      }
      setMessage(nextMessage)
      notify(nextMessage)
      bulkArchiveTarget.onComplete?.()
      setBulkArchiveTarget(null)
      setArchivedSupplierIds((currentValue) => [
        ...new Set([
          ...currentValue,
          ...suppliersToArchive.map((supplier) => String(supplier.id || supplier.supplierId)),
        ]),
      ])
      window.setTimeout(() => {
        setSuppliers((currentValue) => {
          const archivedIdSet = new Set(suppliersToArchive.map((supplier) => String(supplier.id || supplier.supplierId)))
          return currentValue.filter((supplier) => !archivedIdSet.has(String(supplier.id || supplier.supplierId)))
        })
        setArchivedSupplierIds((currentValue) => {
          const archivedIdSet = new Set(suppliersToArchive.map((supplier) => String(supplier.id || supplier.supplierId)))
          return currentValue.filter((id) => !archivedIdSet.has(String(id)))
        })
        loadSuppliers()
      }, 180)
    } catch (error) {
      const nextMessage = {
        success: false,
        message: getSupplierDeleteError(error instanceof Error ? error.message : ''),
      }
      setMessage(nextMessage)
      notify(nextMessage)
    } finally {
      setIsDeleting(false)
    }
  }

  async function handleRestoreSupplier(supplierToRestore) {
    if (!supplierToRestore?.id) {
      return
    }

    try {
      const response = await restoreSupplier(supplierToRestore.id)
      const nextMessage = response.success
        ? { success: true, message: 'Supplier restored successfully.' }
        : { success: false, message: getSupplierDeleteApiError(response) }

      setMessage(nextMessage)
      notify(nextMessage)

      if (response.success) {
        await loadSuppliers()
      }
    } catch (error) {
      const nextMessage = {
        success: false,
        message: getSupplierDeleteError(error instanceof Error ? error.message : 'Supplier restore failed.'),
      }
      setMessage(nextMessage)
      notify(nextMessage)
    }
  }

  if (detailsSupplier) {
    return (
      <div className="page suppliers-page">
        <SupplierDetailsPage
          supplier={detailsSupplier}
          purchases={selectedPurchases}
          payments={selectedPayments}
          initialTab={detailsInitialTab}
          onBack={() => setDetailsSupplier(null)}
          onDocumentsChange={handleSupplierDocumentsChange}
        />
      </div>
    )
  }

  return (
    <div className="page suppliers-page">
      <header className="suppliers-workspace-header" aria-label="Suppliers workspace summary">
        <div className="suppliers-workspace-header__title-row">
          <h1>Suppliers</h1>
          <div className="suppliers-workspace-header__metrics" aria-label="Supplier summary">
            <span className="suppliers-metric-badge suppliers-metric-badge--total">
              <strong>{summary.total}</strong>
              Suppliers
            </span>
            <span className="suppliers-metric-badge suppliers-metric-badge--success">
              <strong>{summary.active}</strong>
              Active
            </span>
            <span className="suppliers-metric-badge suppliers-metric-badge--danger">
              <strong>{summary.blocked}</strong>
              Blocked
            </span>
            <span className="suppliers-metric-badge suppliers-metric-badge--warning">
              <strong>{summary.vendorsWithPendingPayments}</strong>
              Pending Payments
            </span>
          </div>
        </div>
      </header>

      {message ? (
        message.success ? (
          <div className="message-box message-box--success">
            <span>{message.message}</span>
          </div>
        ) : (
          <StateBlock
            type="server"
            title="Supplier data could not be refreshed"
            message={message.message}
            actionLabel={isLoading ? 'Retrying...' : 'Retry'}
            onAction={loadSuppliers}
            compact
          />
        )
      ) : null}

      <div className="content-grid content-grid--single">
        <SuppliersTable
          suppliers={filteredSuppliers}
          filters={filters}
          statusOptions={STATUS_FILTERS}
          categoryOptions={categoryOptions}
          canEdit={canEdit}
          canDelete={canDelete}
          canCreate={canCreate}
          onFilterChange={(name, value) => setFilters((currentValue) => ({ ...currentValue, [name]: value }))}
          onCreate={handleOpenCreate}
          onView={(supplier) => openSupplierDetails(supplier, 'overview')}
          onEdit={handleEdit}
          onDelete={setDeleteTarget}
          onBulkArchive={handleBulkArchiveRequest}
          onRestore={handleRestoreSupplier}
          onPayments={(supplier) => openSupplierDetails(supplier, 'paymentHistory')}
          loading={isLoading}
          loadingSupplierId={loadingSupplierId}
          archivedSupplierIds={archivedSupplierIds}
          emptyMessage={isLoading ? 'Loading suppliers...' : 'No suppliers match the current filters.'}
        />
      </div>

      {isFormOpen ? (
        <FormModal
          title={editingSupplier ? 'Edit Supplier' : 'Add Supplier'}
          onClose={handleCloseForm}
          className="supplier-form-modal-shell"
          dialogClassName="supplier-enterprise-modal"
        >
          <SupplierForm
            key={`${editingSupplier?.id ?? 'new'}-master`}
            initialValues={selectedSupplier}
            canSubmit={editingSupplier ? canEdit : canCreate}
            onSubmit={handleSave}
            onCancel={handleCloseForm}
            isSubmitting={isSaving}
            existingSupplierCodes={supplierProfiles.map((supplier) => supplier.supplierCode).filter(Boolean)}
            categoryOptions={formCategoryOptions}
          />
        </FormModal>
      ) : null}

      {deleteTarget ? (
        <FormModal
          title="Archive Supplier?"
          subtitle="The supplier will be archived and hidden from active procurement records."
          onClose={() => {
            if (!isDeleting) {
              setDeleteTarget(null)
            }
          }}
          dialogClassName="supplier-delete-modal"
        >
          <div className="suppliers-page__delete-dialog">
            <div className="supplier-warning">
              <AlertTriangle size={18} />
              <p>
                Archive supplier <strong>{deleteTarget.name || 'this supplier'}</strong>? Historical purchases, receipts, and payments remain preserved for audit.
              </p>
            </div>
            <div className="button-row suppliers-page__delete-actions">
              <button type="button" className="button" onClick={() => setDeleteTarget(null)} disabled={isDeleting}>
                Cancel
              </button>
              <button type="button" className="button button-danger" onClick={handleConfirmDelete} disabled={isDeleting}>
                {isDeleting ? <LoaderCircle size={16} className="animate-spin" /> : <Archive size={16} />}
                {isDeleting ? 'Archiving...' : 'Archive Supplier'}
              </button>
            </div>
          </div>
        </FormModal>
      ) : null}

      {bulkArchiveTarget ? (
        <FormModal
          title="Archive Selected Suppliers?"
          subtitle="Selected suppliers will be hidden from active procurement records."
          onClose={() => {
            if (!isDeleting) {
              setBulkArchiveTarget(null)
            }
          }}
          dialogClassName="supplier-delete-modal"
        >
          <div className="suppliers-page__delete-dialog">
            <div className="supplier-warning">
              <AlertTriangle size={18} />
              <p>
                Archive <strong>{bulkArchiveTarget.suppliers.length}</strong> selected supplier{bulkArchiveTarget.suppliers.length === 1 ? '' : 's'}?
                Historical purchases, receipts, and payments remain preserved for audit.
              </p>
            </div>
            <ul className="suppliers-page__bulk-list">
              {bulkArchiveTarget.suppliers.slice(0, 5).map((supplier) => (
                <li key={supplier.id || supplier.supplierId || supplier.name}>
                  {supplier.name || supplier.supplierCode || 'Unnamed supplier'}
                </li>
              ))}
              {bulkArchiveTarget.suppliers.length > 5 ? (
                <li>+{bulkArchiveTarget.suppliers.length - 5} more</li>
              ) : null}
            </ul>
            <div className="button-row suppliers-page__delete-actions">
              <button type="button" className="button" onClick={() => setBulkArchiveTarget(null)} disabled={isDeleting}>
                Cancel
              </button>
              <button type="button" className="button button-danger" onClick={handleConfirmBulkArchive} disabled={isDeleting}>
                {isDeleting ? <LoaderCircle size={16} className="animate-spin" /> : <Archive size={16} />}
                {isDeleting ? 'Archiving...' : 'Archive Selected'}
              </button>
            </div>
          </div>
        </FormModal>
      ) : null}
    </div>
  )
}
