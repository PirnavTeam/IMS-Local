import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  LoaderCircle,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Trash2,
} from 'lucide-react'
import FormModal from '../../../layouts/FormModal'
import PageHeader from '../../../components/common/PageHeader'
import StateBlock from '../../../components/common/StateBlock'
import InputField from '../../../components/InputField'
import MobileEntityCard from '../../../components/masterData/MobileEntityCard'
import { ActionMenu, DataTable, FilterBar } from '../../../components/erp'
import { getResponseData } from '../../../api/apiClient'
import { showToast } from '../../../components/common/toast'
import { useAuth } from '../../../hooks/useAuth'
import './Units.css'

const PAGE_SIZES = [8, 10, 15, 25]
const REFERENCE_COMPACT_COLUMN_WIDTHS = {
  name: 250,
  description: 320,
  updatedAt: 170,
  actions: 90,
}

function normalizeText(value) {
  return String(value ?? '').trim()
}

function normalizeComparable(value) {
  return normalizeText(value).toLowerCase()
}

function createInitialForm(hasShortName) {
  return {
    name: '',
    shortName: hasShortName ? '' : undefined,
    description: '',
  }
}

function buildSearchText(item, hasShortName, hasDescription) {
  return [
    item.name,
    hasShortName ? item.shortName : '',
    hasDescription ? item.description : '',
  ].filter(Boolean).join(' ').toLowerCase()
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

function formatReferenceDate(value) {
  if (!value) {
    return '-'
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return '-'
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}

function exportReferenceCsv(items, itemLabel, hasDescription, hasShortName) {
  const headers = [
    itemLabel,
    hasShortName ? 'Abbreviation' : 'Description',
    'Last Updated',
  ]
  const rows = items.map((item) => [
    item.name,
    hasShortName ? item.shortName : hasDescription ? item.description : '',
    item.updatedAt || item.createdAt || '',
  ])
  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCsvValue).join(','))
    .join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = `${itemLabel}s.csv`
  link.click()
  URL.revokeObjectURL(url)
}

function printReferenceItems(items, title, itemLabel, hasDescription, hasShortName) {
  const rows = items.map((item) => `
    <tr>
      <td><strong>${escapeHtml(item.name || `Unnamed ${itemLabel.toLowerCase()}`)}</strong><span>ID ${escapeHtml(item.id)}</span></td>
      <td>${escapeHtml(hasShortName ? item.shortName : hasDescription ? item.description || 'No description' : '-')}</td>
      <td>${escapeHtml(formatReferenceDate(item.updatedAt || item.createdAt))}</td>
    </tr>
  `).join('')
  const printWindow = window.open('', '_blank')

  if (!printWindow) {
    return
  }

  printWindow.document.write(`<!doctype html><html><head><title>${escapeHtml(title)}</title><style>
    body { margin: 28px; color: #111827; font: 13px Arial, sans-serif; }
    h1 { margin: 0 0 16px; font-size: 20px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 8px 10px; border: 1px solid #dbe4f0; text-align: left; vertical-align: top; }
    th { background: #f8fafc; color: #475569; font-size: 12px; }
    td span { display: block; color: #64748b; margin-top: 2px; }
  </style></head><body>
    <h1>${escapeHtml(title)}</h1>
    <table>
      <thead><tr><th>${escapeHtml(itemLabel)}</th><th>${hasShortName ? 'Abbreviation' : 'Description'}</th><th>Last Updated</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </body></html>`)
  printWindow.document.close()
  printWindow.focus()
  printWindow.print()
}

function ReferenceStatCard({ label, value, helper, icon: Icon }) {
  return (
    <article className="reference-stat">
      <span className="reference-stat__icon" aria-hidden="true">
        <Icon size={17} />
      </span>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        <span>{helper}</span>
      </div>
    </article>
  )
}

function ReferenceToolbar({
  itemLabel,
  searchTerm,
  onSearchChange,
  onRefresh,
  onCreate,
  isLoading,
  canCreate,
}) {
  return (
    <section className="reference-toolbar" aria-label={`${itemLabel} table tools`}>
      <label className="reference-toolbar__search">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          value={searchTerm}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={`Search ${itemLabel.toLowerCase()}s...`}
          aria-label={`Search ${itemLabel.toLowerCase()}s`}
          autoComplete="off"
        />
      </label>

      <div className="reference-toolbar__actions">
        <button
          type="button"
          className="button button-secondary reference-button"
          onClick={onRefresh}
          disabled={isLoading}
        >
          <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />
          Refresh
        </button>
        {canCreate ? (
          <button
            type="button"
            className="button button-primary reference-button"
            onClick={onCreate}
          >
            <Plus size={16} />
            Add {itemLabel}
          </button>
        ) : null}
      </div>
    </section>
  )
}

function ReferenceTable({
  itemLabel,
  items,
  hasShortName,
  isLoading,
  canEdit,
  canDelete,
  onEdit,
  onDelete,
  icon: Icon,
}) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(8)

  useEffect(() => {
    setPage(1)
  }, [items.length, pageSize])

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const startIndex = (currentPage - 1) * pageSize
  const pagedItems = items.slice(startIndex, startIndex + pageSize)

  if (isLoading) {
    return (
      <div className="reference-table-shell">
        <div className="reference-loading" role="status" aria-live="polite">
          <div className="reference-loading__header">
            <LoaderCircle size={18} className="animate-spin" />
            <span>Loading {itemLabel.toLowerCase()} records...</span>
          </div>
          <div className="reference-loading__rows" aria-hidden="true">
            {Array.from({ length: 6 }).map((_, index) => (
              <span key={index} />
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="reference-table-shell">
        <div className="reference-empty">
          <span className="reference-empty__icon" aria-hidden="true">
            <Icon size={24} />
          </span>
          <strong>No {itemLabel.toLowerCase()}s found</strong>
          <p>Create a clean reference record or adjust your search filter.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="reference-table-shell">
      <div className="reference-table-scroll" aria-label={`${itemLabel} desktop table`}>
        <table className="reference-table">
          <thead>
            <tr>
              <th>{itemLabel} Name</th>
              <th>{hasShortName ? 'Abbreviation' : 'Description'}</th>
              <th className="reference-table__actions-heading">Actions</th>
            </tr>
          </thead>
          <tbody>
            {pagedItems.map((item) => (
              <tr key={item.id}>
                <td data-label={`${itemLabel} Name`}>
                  <div className="reference-entity">
                    <span className="reference-entity__mark" aria-hidden="true">
                      {normalizeText(item.name).slice(0, 1).toUpperCase() || 'R'}
                    </span>
                    <div>
                      <strong>{item.name}</strong>
                      <span>ID {item.id}</span>
                    </div>
                  </div>
                </td>
                <td data-label={hasShortName ? 'Abbreviation' : 'Description'}>
                  {hasShortName ? (
                    <span className="reference-chip">{item.shortName}</span>
                  ) : (
                    <span className={item.description ? 'reference-muted-text' : 'reference-empty-text'}>
                      {item.description || 'No description'}
                    </span>
                  )}
                </td>
                <td data-label="Actions">
                  <div className="reference-row-actions">
                    {canEdit ? (
                      <button
                        type="button"
                        className="button button-secondary reference-action-button"
                        onClick={() => onEdit(item)}
                        aria-label={`Edit ${item.name}`}
                        title="Edit"
                      >
                        <Pencil size={15} />
                        Edit
                      </button>
                    ) : null}
                    {canDelete ? (
                      <button
                        type="button"
                        className="button button-danger reference-action-button"
                        onClick={() => onDelete(item)}
                        aria-label={`Delete ${item.name}`}
                        title="Delete"
                      >
                        <Trash2 size={15} />
                        Delete
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="reference-mobile-list" aria-label={`${itemLabel} mobile list`}>
        {pagedItems.map((item) => (
          <MobileEntityCard
            key={item.id}
            eyebrow={itemLabel}
            title={item.name}
            subtitle={`ID ${item.id}`}
            status={
              hasShortName ? (
                <span className="reference-chip">{item.shortName}</span>
              ) : null
            }
            description={!hasShortName ? (item.description || 'No description') : null}
            metadata={[
              { label: 'Record ID', value: item.id },
              hasShortName
                ? { label: 'Abbreviation', value: item.shortName }
                : { label: 'Context', value: item.description || 'No description' },
            ]}
            actions={
              <div className="reference-row-actions">
                {canEdit ? (
                  <button
                    type="button"
                    className="button button-secondary reference-action-button"
                    onClick={() => onEdit(item)}
                    aria-label={`Edit ${item.name}`}
                    title="Edit"
                  >
                    <Pencil size={15} />
                    Edit
                  </button>
                ) : null}
                {canDelete ? (
                  <button
                    type="button"
                    className="button button-danger reference-action-button"
                    onClick={() => onDelete(item)}
                    aria-label={`Delete ${item.name}`}
                    title="Delete"
                  >
                    <Trash2 size={15} />
                    Delete
                  </button>
                ) : null}
              </div>
            }
          />
        ))}
      </div>

      <div className="reference-pagination">
        <div className="reference-pagination__metrics">
          <label className="reference-pagination__rows">
            <span>Rows</span>
            <select
              value={pageSize}
              onChange={(event) => setPageSize(Number(event.target.value))}
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
          <span>
            {startIndex + 1}-{Math.min(startIndex + pageSize, items.length)} of {items.length}
          </span>
        </div>

        <div className="reference-pagination__controls">
          <button
            type="button"
            className="button button-secondary reference-pagination__button"
            onClick={() => setPage((value) => Math.max(value - 1, 1))}
            disabled={currentPage === 1}
          >
            <ChevronLeft size={16} />
            Prev
          </button>
          <span className="reference-pagination__indicator">{currentPage}/{totalPages}</span>
          <button
            type="button"
            className="button button-secondary reference-pagination__button"
            onClick={() => setPage((value) => Math.min(value + 1, totalPages))}
            disabled={currentPage === totalPages}
          >
            Next
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}

function ReferenceForm({
  itemLabel,
  items,
  editingItem,
  hasDescription,
  hasShortName,
  onSubmit,
  onCancel,
  isSubmitting,
}) {
  const isEditing = Boolean(editingItem?.id)
  const [formData, setFormData] = useState(() => ({
    ...createInitialForm(hasShortName),
    name: editingItem?.name ?? '',
    shortName: hasShortName ? editingItem?.shortName ?? '' : undefined,
    description: hasDescription ? editingItem?.description ?? '' : '',
  }))
  const [touched, setTouched] = useState({})

  const name = normalizeText(formData.name)
  const shortName = normalizeText(formData.shortName)
  const description = normalizeText(formData.description)

  const duplicateName = items.some((item) =>
    normalizeComparable(item.name) === normalizeComparable(name) &&
    String(item.id) !== String(editingItem?.id ?? ''),
  )
  const duplicateShortName = hasShortName && items.some((item) =>
    normalizeComparable(item.shortName) === normalizeComparable(shortName) &&
    String(item.id) !== String(editingItem?.id ?? ''),
  )

  const errors = {
    name: !name
      ? `${itemLabel} name is required.`
      : duplicateName
        ? `${itemLabel} name already exists.`
        : '',
    shortName: hasShortName
      ? !shortName
        ? 'Abbreviation is required.'
        : duplicateShortName
          ? 'This abbreviation is already used.'
          : ''
      : '',
  }
  const isFormValid = Object.values(errors).every((value) => !value)
  const hasChanges = isEditing
    ? name !== normalizeText(editingItem?.name) ||
    (hasShortName && shortName !== normalizeText(editingItem?.shortName)) ||
    (hasDescription && description !== normalizeText(editingItem?.description))
    : Boolean(name || shortName || description)
  const canSubmit = isFormValid && hasChanges && !isSubmitting

  function handleChange(event) {
    const { name: fieldName, value } = event.target
    setFormData((currentValue) => ({
      ...currentValue,
      [fieldName]: value,
    }))
  }

  function handleBlur(event) {
    setTouched((currentValue) => ({
      ...currentValue,
      [event.target.name]: true,
    }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    setTouched({ name: true, shortName: true })

    if (!canSubmit) {
      return
    }

    onSubmit({
      name,
      shortName,
      description,
    })
  }

  return (
    <form className="reference-form" onSubmit={handleSubmit} autoComplete="off">
      <div className="reference-form__body">

        <div className="reference-form__grid">
          <InputField
            id="reference-name"
            name="name"
            label={`${itemLabel} name`}
            value={formData.name}
            onChange={handleChange}
            onBlur={handleBlur}
            error={touched.name ? errors.name : ''}
            placeholder={
              hasShortName
                ? 'Example: Kilogram'
                : 'Example: Lenovo'
            }
            maxLength={hasShortName ? 120 : 160}
          />

          {hasShortName ? (
            <InputField
              id="reference-short-name"
              name="shortName"
              label="Abbreviation"
              value={formData.shortName}
              onChange={handleChange}
              onBlur={handleBlur}
              error={touched.shortName ? errors.shortName : ''}
              placeholder="Example: kg"
              maxLength={32}
            />
          ) : null}

          {hasDescription ? (
            <InputField
              id="reference-description"
              name="description"
              label="Description"
              textarea
              rows={4}
              className="field--full"
              value={formData.description}
              onChange={handleChange}
              onBlur={handleBlur}
              placeholder="Optional sourcing, warranty, or catalog note"
              helperText="Descriptions help purchasing and stock teams choose the right brand."
              maxLength={500}
            />
          ) : null}
        </div>
      </div>

      <div className="reference-form__footer">
        <button
          type="button"
          className="button button-secondary reference-button"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="button button-primary reference-button"
          disabled={!canSubmit}
        >
          {isSubmitting ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />}
          {isSubmitting ? 'Saving...' : 'Save'}
        </button>
      </div>
    </form>
  )
}

function ConfirmDialog({
  itemLabel,
  item,
  onCancel,
  onConfirm,
  isDeleting,
}) {
  return (
    <div className="reference-confirm">
      <div className="reference-confirm__body">
        <span className="reference-confirm__icon" aria-hidden="true">
          <AlertTriangle size={20} />
        </span>
        <div>
          <h3>Delete {itemLabel.toLowerCase()}</h3>
          <p>
            Delete <strong>{item.name}</strong>? This action removes it from IMS reference data.
          </p>
        </div>
      </div>
      <div className="reference-form__footer">
        <button
          type="button"
          className="button button-secondary reference-button"
          onClick={onCancel}
          disabled={isDeleting}
        >
          Cancel
        </button>
        <button
          type="button"
          className="button button-danger reference-button"
          onClick={onConfirm}
          disabled={isDeleting}
        >
          {isDeleting ? <LoaderCircle size={16} className="animate-spin" /> : <Trash2 size={16} />}
          {isDeleting ? 'Deleting...' : 'Delete'}
        </button>
      </div>
    </div>
  )
}

export default function ReferenceManager({
  title,
  subtitle,
  itemLabel,
  permissionKey,
  icon: Icon,
  fetchItems,
  createItem,
  updateItem,
  deleteItem,
  normalizeItem,
  hasDescription = false,
  hasShortName = false,
  compactWorkspace = false,
}) {
  const { hasPermission } = useAuth()
  const [items, setItems] = useState([])
  const [isLoading, setIsLoading] = useState(() => !fetchItems.hasCache?.())
  const [isSaving, setIsSaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [editingItem, setEditingItem] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [selectedItemIds, setSelectedItemIds] = useState([])

  const canCreate = hasPermission(permissionKey, 'create')
  const canEdit = hasPermission(permissionKey, 'edit')
  const canDelete = hasPermission(permissionKey, 'delete')
  const isEditing = Boolean(editingItem?.id)

  const loadItems = useCallback(async function loadItems(options = {}) {
    const force = Boolean(options.force)
    const shouldShowLoading = options.showLoading ?? (force || !fetchItems.hasCache?.())

    if (shouldShowLoading) {
      setIsLoading(true)
    }

    setError('')

    try {
      const response = await fetchItems({ force })

      if (!response.success) {
        throw new Error(response.error || `Unable to load ${title.toLowerCase()}.`)
      }

      setItems((response.data ?? []).map(normalizeItem))
    } catch (loadError) {
      const message =
        loadError instanceof Error
          ? loadError.message
          : `Unable to load ${title.toLowerCase()}.`
      setError(message)
      setItems([])
      showToast({ type: 'error', title, message })
    } finally {
      setIsLoading(false)
    }
  }, [fetchItems, normalizeItem, title])

  useEffect(() => {
    loadItems({ showLoading: !fetchItems.hasCache?.() })
  }, [fetchItems, loadItems])

  const summary = useMemo(() => ({
    total: items.length,
    described: items.filter((item) => normalizeText(item.description)).length,
    abbreviated: items.filter((item) => normalizeText(item.shortName)).length,
  }), [items])

  const filteredItems = useMemo(() => {
    const normalizedSearch = normalizeComparable(searchTerm)

    if (!normalizedSearch) {
      return items
    }

    return items.filter((item) =>
      buildSearchText(item, hasShortName, hasDescription).includes(normalizedSearch),
    )
  }, [hasDescription, hasShortName, items, searchTerm])

  const selectedItems = useMemo(() => {
    const selectedIdSet = new Set(selectedItemIds.map(String))
    return items.filter((item) => selectedIdSet.has(String(item.id || '')))
  }, [items, selectedItemIds])
  const hasSelectedItems = selectedItems.length > 0

  useEffect(() => {
    const visibleIdSet = new Set(items.map((item) => String(item.id || '')))
    setSelectedItemIds((currentValue) => currentValue.filter((id) => visibleIdSet.has(String(id))))
  }, [items])

  async function handleSubmit(values) {
    setIsSaving(true)

    const payload = hasShortName
      ? { name: values.name, shortName: values.shortName }
      : { name: values.name, description: values.description }

    try {
      const response = isEditing
        ? await updateItem(editingItem.id, payload)
        : await createItem(payload)

      if (!response.success) {
        throw new Error(response.error || `Unable to save ${itemLabel.toLowerCase()}.`)
      }

      const savedItem = getResponseData(response)
        ? normalizeItem(getResponseData(response))
        : null

      if (savedItem?.id) {
        setItems((currentValue) => {
          const exists = currentValue.some((item) => String(item.id) === String(savedItem.id))

          return exists
            ? currentValue.map((item) => String(item.id) === String(savedItem.id) ? savedItem : item)
            : [savedItem, ...currentValue]
        })
        void loadItems({ force: true, showLoading: false })
      } else {
        await loadItems({ force: true, showLoading: false })
      }

      showToast({
        type: 'success',
        title,
        message: `${itemLabel} ${isEditing ? 'updated' : 'created'} successfully.`,
      })
      setEditingItem(null)
    } catch (saveError) {
      showToast({
        type: 'error',
        title,
        message:
          saveError instanceof Error
            ? saveError.message
            : `Unable to save ${itemLabel.toLowerCase()}.`,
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
      const response = await deleteItem(deleteTarget.id)

      if (!response.success) {
        throw new Error(response.error || `Unable to delete ${itemLabel.toLowerCase()}.`)
      }

      setItems((currentValue) =>
        currentValue.filter((item) => String(item.id) !== String(deleteTarget.id)),
      )
      setSelectedItemIds((currentValue) =>
        currentValue.filter((id) => String(id) !== String(deleteTarget.id)),
      )
      void loadItems({ force: true, showLoading: false })
      showToast({
        type: 'success',
        title,
        message: `${itemLabel} deleted successfully.`,
      })
      setDeleteTarget(null)
    } catch (deleteError) {
      showToast({
        type: 'error',
        title,
        message:
          deleteError instanceof Error
            ? deleteError.message
            : `Unable to delete ${itemLabel.toLowerCase()}.`,
      })
    } finally {
      setIsDeleting(false)
    }
  }

  async function handleBulkDelete() {
    if (!canDelete || selectedItems.length === 0) {
      return
    }

    setIsDeleting(true)

    try {
      for (const item of selectedItems) {
        const response = await deleteItem(item.id)

        if (!response.success) {
          throw new Error(response.error || `Unable to delete ${item.name || itemLabel.toLowerCase()}.`)
        }
      }

      setSelectedItemIds([])
      showToast({
        type: 'success',
        title,
        message: `${selectedItems.length} ${itemLabel.toLowerCase()} record${selectedItems.length === 1 ? '' : 's'} deleted successfully.`,
      })
      await loadItems({ force: true, showLoading: false })
    } catch (deleteError) {
      showToast({
        type: 'error',
        title,
        message:
          deleteError instanceof Error
            ? deleteError.message
            : `Unable to delete selected ${itemLabel.toLowerCase()} records.`,
      })
    } finally {
      setIsDeleting(false)
    }
  }

  const compactColumns = useMemo(() => [
    {
      key: 'name',
      label: `${itemLabel} Name`,
      sortable: true,
      mobilePrimary: true,
      className: 'reference-compact-col-name',
      tableWidth: REFERENCE_COMPACT_COLUMN_WIDTHS.name,
      style: { width: REFERENCE_COMPACT_COLUMN_WIDTHS.name, minWidth: REFERENCE_COMPACT_COLUMN_WIDTHS.name, maxWidth: REFERENCE_COMPACT_COLUMN_WIDTHS.name },
      headerStyle: { width: REFERENCE_COMPACT_COLUMN_WIDTHS.name, minWidth: REFERENCE_COMPACT_COLUMN_WIDTHS.name, maxWidth: REFERENCE_COMPACT_COLUMN_WIDTHS.name },
      searchValue: (item) => buildSearchText(item, hasShortName, hasDescription),
      render: (item) => (
        <div className="reference-compact-identity">
          <strong title={item.name || `Unnamed ${itemLabel.toLowerCase()}`}>
            {item.name || `Unnamed ${itemLabel.toLowerCase()}`}
          </strong>
          <span>ID {item.id}</span>
        </div>
      ),
    },
    {
      key: hasShortName ? 'shortName' : 'description',
      label: hasShortName ? 'Abbreviation' : 'Description',
      sortable: true,
      mobileDescription: true,
      className: 'reference-compact-col-description',
      tableWidth: REFERENCE_COMPACT_COLUMN_WIDTHS.description,
      style: { width: REFERENCE_COMPACT_COLUMN_WIDTHS.description, minWidth: REFERENCE_COMPACT_COLUMN_WIDTHS.description, maxWidth: REFERENCE_COMPACT_COLUMN_WIDTHS.description },
      headerStyle: { width: REFERENCE_COMPACT_COLUMN_WIDTHS.description, minWidth: REFERENCE_COMPACT_COLUMN_WIDTHS.description, maxWidth: REFERENCE_COMPACT_COLUMN_WIDTHS.description },
      render: (item) => (
        <span className={normalizeText(hasShortName ? item.shortName : item.description) ? 'reference-compact-text' : 'reference-compact-text is-empty'}>
          {hasShortName ? item.shortName || 'Not set' : item.description || 'No description'}
        </span>
      ),
    },
    {
      key: 'updatedAt',
      label: 'Last Updated',
      sortable: true,
      className: 'reference-compact-col-date',
      tableWidth: REFERENCE_COMPACT_COLUMN_WIDTHS.updatedAt,
      style: { width: REFERENCE_COMPACT_COLUMN_WIDTHS.updatedAt, minWidth: REFERENCE_COMPACT_COLUMN_WIDTHS.updatedAt, maxWidth: REFERENCE_COMPACT_COLUMN_WIDTHS.updatedAt },
      headerStyle: { width: REFERENCE_COMPACT_COLUMN_WIDTHS.updatedAt, minWidth: REFERENCE_COMPACT_COLUMN_WIDTHS.updatedAt, maxWidth: REFERENCE_COMPACT_COLUMN_WIDTHS.updatedAt },
      sortValue: (item) => new Date(item.updatedAt || item.createdAt || 0).getTime() || 0,
      render: (item) => formatReferenceDate(item.updatedAt || item.createdAt),
    },
    {
      key: 'actions',
      label: 'Actions',
      searchable: false,
      hideable: false,
      className: 'reference-compact-col-actions',
      tableWidth: REFERENCE_COMPACT_COLUMN_WIDTHS.actions,
      style: { width: REFERENCE_COMPACT_COLUMN_WIDTHS.actions, minWidth: REFERENCE_COMPACT_COLUMN_WIDTHS.actions, maxWidth: REFERENCE_COMPACT_COLUMN_WIDTHS.actions },
      headerStyle: { width: REFERENCE_COMPACT_COLUMN_WIDTHS.actions, minWidth: REFERENCE_COMPACT_COLUMN_WIDTHS.actions, maxWidth: REFERENCE_COMPACT_COLUMN_WIDTHS.actions },
      render: (item) => (
        <ActionMenu
          iconOnly
          className="inventory-row-action-menu"
          label={`Actions for ${item.name || itemLabel}`}
          actions={[
            canEdit ? {
              key: 'edit',
              label: 'Edit',
              icon: Pencil,
              onClick: () => setEditingItem(item),
            } : null,
            canDelete ? {
              key: 'delete',
              label: 'Delete',
              icon: Trash2,
              tone: 'danger',
              onClick: () => setDeleteTarget(item),
            } : null,
          ]}
        />
      ),
    },
  ], [canDelete, canEdit, hasDescription, hasShortName, itemLabel])

  const compactSelectedToolbar = hasSelectedItems ? (
    <FilterBar className="reference-compact-selection-actions" ariaLabel={`Selected ${itemLabel} actions`}>
      <div className="reference-compact-selection-summary" aria-live="polite">
        <Check size={15} />
        <strong>{selectedItems.length} selected</strong>
      </div>
      <button
        type="button"
        className="button button-secondary reference-compact-selection-button"
        onClick={() => exportReferenceCsv(selectedItems, itemLabel, hasDescription, hasShortName)}
      >
        <Download size={15} />
        Export
      </button>
      <button
        type="button"
        className="button button-secondary reference-compact-selection-button"
        onClick={() => printReferenceItems(selectedItems, title, itemLabel, hasDescription, hasShortName)}
      >
        <Printer size={15} />
        Print
      </button>
      {canDelete ? (
        <button
          type="button"
          className="button button-secondary reference-compact-selection-button reference-compact-selection-button--danger"
          onClick={handleBulkDelete}
          disabled={isDeleting}
        >
          <Trash2 size={15} />
          Delete
        </button>
      ) : null}
      <button
        type="button"
        className="button button-secondary reference-compact-selection-button"
        onClick={() => setSelectedItemIds([])}
      >
        Clear
      </button>
    </FilterBar>
  ) : null

  if (compactWorkspace) {
    const configuredCount = items.filter((item) => normalizeText(
      hasShortName ? item.shortName : item.description,
    )).length
    const missingCount = Math.max(items.length - configuredCount, 0)
    const configuredLabel = hasShortName ? 'With Abbreviation' : 'With Description'
    const missingLabel = hasShortName ? 'Missing Abbreviation' : 'Without Description'

    return (
      <div className="page reference-page reference-page--compact">
        <header className="reference-compact-header" aria-label={`${title} summary`}>
          <div className="reference-compact-header__main">
            <h1>{title}</h1>
            <div className="reference-compact-header__metrics">
              <span className="reference-compact-metric reference-compact-metric--success">
                {items.length} {title}
              </span>
              <span className="reference-compact-metric reference-compact-metric--info">
                {configuredCount} {configuredLabel}
              </span>
              <span className="reference-compact-metric reference-compact-metric--warning">
                {missingCount} {missingLabel}
              </span>
            </div>
          </div>
          <div className="reference-compact-header__actions">
            {canCreate ? (
              <button
                type="button"
                className="button button-primary"
                onClick={() => setEditingItem(createInitialForm(hasShortName))}
              >
                <Plus size={16} />
                Add {itemLabel}
              </button>
            ) : null}
          </div>
        </header>

        {error ? (
          <StateBlock
            type="server"
            title={`We could not load ${title.toLowerCase()}`}
            message={error}
            actionLabel="Retry"
            onAction={() => loadItems({ force: true })}
            compact
          />
        ) : null}

        <div className="card reference-compact-table-card">
          <DataTable
            className="reference-compact-data-table"
            rows={items}
            columns={compactColumns}
            loading={isLoading}
            defaultPageSize={20}
            defaultSortKey="name"
            defaultSortDirection="asc"
            showSearch={!hasSelectedItems}
            splitToolbar
            filterContent={compactSelectedToolbar}
            searchPlaceholder={`Search ${title.toLowerCase()}...`}
            emptyMessage={`No ${title.toLowerCase()} found.`}
            columnStorageKey={`ims.${title.toLowerCase()}.visibleColumns.compact.v1`}
            defaultVisibleColumnKeys={['name', hasShortName ? 'shortName' : 'description', 'actions']}
            fitExplicitColumnsToContainer
            enableRowSelection
            selectedRowKeys={selectedItemIds}
            onSelectionChange={setSelectedItemIds}
            keyField="id"
          />
        </div>

        {editingItem ? (
          <FormModal
            title={`${isEditing ? 'Edit' : 'Create'} ${itemLabel}`}
            onClose={() => !isSaving && setEditingItem(null)}
            dialogClassName="reference-modal"
          >
            <ReferenceForm
              itemLabel={itemLabel}
              items={items}
              editingItem={isEditing ? editingItem : null}
              hasDescription={hasDescription}
              hasShortName={hasShortName}
              onSubmit={handleSubmit}
              onCancel={() => setEditingItem(null)}
              isSubmitting={isSaving}
            />
          </FormModal>
        ) : null}

        {deleteTarget ? (
          <FormModal
            title={`Delete ${itemLabel}`}
            subtitle="Confirm before changing reference data."
            onClose={() => !isDeleting && setDeleteTarget(null)}
            dialogClassName="reference-modal reference-modal--confirm"
          >
            <ConfirmDialog
              itemLabel={itemLabel}
              item={deleteTarget}
              onCancel={() => setDeleteTarget(null)}
              onConfirm={confirmDelete}
              isDeleting={isDeleting}
            />
          </FormModal>
        ) : null}
      </div>
    )
  }

  return (
    <div className="page catalog-page reference-page">
      <PageHeader
        icon={Icon}
        title={title}
        description={subtitle}
      />

      {error ? (
        <StateBlock
          type="server"
          title={`We could not load ${title.toLowerCase()}`}
          message={error}
          actionLabel="Retry"
          onAction={() => loadItems({ force: true })}
          compact
        />
      ) : null}

      <section className="reference-stats" aria-label={`${title} summary`}>
        <ReferenceStatCard
          icon={Icon}
          label={`Total ${itemLabel}s`}
          value={summary.total}
          helper="Available for products and stock workflows."
        />
        {hasShortName ? (
          <ReferenceStatCard
            icon={FileText}
            label="Configured Abbreviations"
            value={summary.abbreviated}
            helper="Short names ready for quantity displays."
          />
        ) : (
          <ReferenceStatCard
            icon={FileText}
            label="Brands With Description"
            value={summary.described}
            helper="Records carrying buying context."
          />
        )}
      </section>

      <section className="reference-panel">
        <ReferenceToolbar
          itemLabel={itemLabel}
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          onRefresh={() => loadItems({ force: true })}
          onCreate={() => setEditingItem(createInitialForm(hasShortName))}
          isLoading={isLoading}
          canCreate={canCreate}
        />

        <ReferenceTable
          itemLabel={itemLabel}
          items={filteredItems}
          hasShortName={hasShortName}
          isLoading={isLoading}
          canEdit={canEdit}
          canDelete={canDelete}
          onEdit={setEditingItem}
          onDelete={setDeleteTarget}
          icon={Icon}
        />
      </section>

      {editingItem ? (
        <FormModal
          title={`${isEditing ? 'Edit' : 'Create'} ${itemLabel}`}
          subtitle="Maintain reusable catalog reference data."
          onClose={() => !isSaving && setEditingItem(null)}
          dialogClassName="reference-modal"
        >
          <ReferenceForm
            itemLabel={itemLabel}
            items={items}
            editingItem={isEditing ? editingItem : null}
            hasDescription={hasDescription}
            hasShortName={hasShortName}
            onSubmit={handleSubmit}
            onCancel={() => setEditingItem(null)}
            isSubmitting={isSaving}
          />
        </FormModal>
      ) : null}

      {deleteTarget ? (
        <FormModal
          title={`Delete ${itemLabel}`}
          subtitle="Confirm before changing reference data."
          onClose={() => !isDeleting && setDeleteTarget(null)}
          dialogClassName="reference-modal reference-modal--confirm"
        >
          <ConfirmDialog
            itemLabel={itemLabel}
            item={deleteTarget}
            onCancel={() => setDeleteTarget(null)}
            onConfirm={confirmDelete}
            isDeleting={isDeleting}
          />
        </FormModal>
      ) : null}
    </div>
  )
}
