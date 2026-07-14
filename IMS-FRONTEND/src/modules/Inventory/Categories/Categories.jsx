import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Boxes,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  Pencil,
  Plus,
  Printer,
  Save,
  Trash2,
} from 'lucide-react'
import {
  createCategory,
  deleteCategory,
  getCategories,
  normalizeCategory,
  updateCategory,
} from '../../../api/productApi'
import FormModal from '../../../layouts/FormModal'
import StateBlock from '../../../components/common/StateBlock'
import InputField from '../../../components/InputField'
import SearchableSelect from '../../../components/SearchableSelect'
import { ActionMenu, DataTable, FilterBar, StatusBadge } from '../../../components/erp'
import { showToast } from '../../../components/common/toast'
import { useAuth } from '../../../hooks/useAuth'
import './Categories.css'

const CATALOG_STRUCTURE_UPDATED_EVENT = 'ims:catalog-structure-updated'
const CATEGORY_COLUMNS_STORAGE_KEY = 'ims.categories.table.visibleColumns.warehouseParity.v1'
const CATEGORY_DEFAULT_COLUMNS = ['name', 'parentId', 'childCount', 'status', 'actions']
const CATEGORY_COLUMN_WIDTHS = {
  name: 250,
  parentId: 170,
  childCount: 124,
  status: 96,
  updatedAt: 170,
  actions: 90,
}

function clean(value) {
  return String(value ?? '').trim()
}

function comparable(value) {
  return clean(value).toLowerCase()
}

function categoryIdOf(category) {
  return String(category?.id ?? category?.categoryId ?? '')
}

function parentIdOf(category) {
  return String(category?.parentId ?? '')
}

function sortByName(items) {
  return [...items].sort((first, second) =>
    first.name.localeCompare(second.name, undefined, { sensitivity: 'base' }),
  )
}

function getLegacyChildren(categories, parentId) {
  return sortByName(
    categories.filter((category) => parentIdOf(category) === String(parentId ?? '')),
  )
}

function childSubCategoriesOf(category) {
  return Array.isArray(category?.childSubCategories)
    ? sortByName(category.childSubCategories)
    : []
}

function getSubcategoryCount(category) {
  const children = childSubCategoriesOf(category)
  const count = Number(category?.subcategoryCount)
  return Number.isFinite(count) ? count : children.length
}

function hasChildSubCategories(category) {
  return getSubcategoryCount(category) > 0 || childSubCategoriesOf(category).length > 0
}

function getDescendantIds(categories, categoryId) {
  const result = new Set()
  const queue = [String(categoryId)]

  while (queue.length) {
    const currentId = queue.shift()
    const children = categories.filter((category) => parentIdOf(category) === currentId)

    children.forEach((child) => {
      const childId = categoryIdOf(child)
      if (!result.has(childId)) {
        result.add(childId)
        queue.push(childId)
      }
    })
  }

  return result
}

function buildPath(categories, category) {
  const names = [category.name]
  let parentId = parentIdOf(category)
  const visited = new Set([categoryIdOf(category)])

  while (parentId) {
    if (visited.has(parentId)) {
      break
    }

    visited.add(parentId)
    const parent = categories.find((item) => categoryIdOf(item) === parentId)
    if (!parent) {
      break
    }

    names.unshift(parent.name)
    parentId = parentIdOf(parent)
  }

  return names.join(' / ')
}

function buildVisibleRows(categories, expandedIds) {
  const rows = []

  sortByName(categories).forEach((category) => {
    const categoryId = categoryIdOf(category)
    const children = childSubCategoriesOf(category)
    const childCount = getSubcategoryCount(category)
    const hasChildren = childCount > 0 || children.length > 0

    rows.push({
      ...category,
      id: categoryId,
      rowType: 'category',
      depth: 0,
      childCount,
      hasChildren,
      sortPath: category.name,
    })

    if (expandedIds.has(categoryId)) {
      children.forEach((child) => {
        rows.push({
          ...child,
          id: `${categoryId}-sub-${child.id}`,
          rowType: 'subcategory',
          parentCategoryId: categoryId,
          parentName: category.name,
          depth: 1,
          childCount: 0,
          hasChildren: false,
          sortPath: `${category.name} / ${child.name}`,
        })
      })
    }
  })

  return rows
}

function upsertCategories(currentCategories, nextCategories) {
  const map = new Map(currentCategories.map((category) => [categoryIdOf(category), category]))
  nextCategories.forEach((category) => {
    map.set(categoryIdOf(category), normalizeCategory(category))
  })
  return sortByName([...map.values()])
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

function formatDate(value) {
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

function categoryParentLabel(categories, category) {
  if (category.rowType === 'subcategory') {
    return category.parentName || category.categoryName || 'Parent category'
  }

  const parent = categories.find((item) => categoryIdOf(item) === parentIdOf(category))
  return parent?.name || 'Main category'
}

function exportCategoriesCsv(categories, allCategories) {
  const headers = ['Category', 'Description', 'Parent', 'Subcategories', 'Status', 'Last Updated']
  const rows = categories.map((category) => [
    category.name,
    category.description,
    categoryParentLabel(allCategories, category),
    category.rowType === 'subcategory' ? 'Child item' : category.childCount,
    category.status || 'Active',
    category.updatedAt || category.createdAt || '',
  ])
  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCsvValue).join(','))
    .join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'Categories.csv'
  link.click()
  URL.revokeObjectURL(url)
}

function printCategories(categories, allCategories) {
  const rows = categories.map((category) => `
    <tr>
      <td><strong>${escapeHtml(category.name || 'Unnamed category')}</strong><span>${escapeHtml(category.description || 'No description provided')}</span></td>
      <td>${escapeHtml(categoryParentLabel(allCategories, category))}</td>
      <td>${escapeHtml(category.rowType === 'subcategory' ? 'Child item' : category.childCount)}</td>
      <td>${escapeHtml(category.status || 'Active')}</td>
      <td>${escapeHtml(formatDate(category.updatedAt || category.createdAt))}</td>
    </tr>
  `).join('')
  const printWindow = window.open('', '_blank')

  if (!printWindow) {
    return
  }

  printWindow.document.write(`<!doctype html><html><head><title>Categories</title><style>
    body { margin: 28px; color: #111827; font: 13px Arial, sans-serif; }
    h1 { margin: 0 0 16px; font-size: 20px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 8px 10px; border: 1px solid #dbe4f0; text-align: left; vertical-align: top; }
    th { background: #f8fafc; color: #475569; font-size: 12px; }
    td span { display: block; color: #64748b; margin-top: 2px; }
  </style></head><body>
    <h1>Categories</h1>
    <table>
      <thead><tr><th>Category</th><th>Parent</th><th>Subcategories</th><th>Status</th><th>Last Updated</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </body></html>`)
  printWindow.document.close()
  printWindow.focus()
  printWindow.print()
}

function CategoriesHeader({ canCreate, summary, onAdd }) {
  const metrics = [
    { key: 'total', label: 'Categories', value: summary.total, tone: 'success' },
    { key: 'main', label: 'Main Categories', value: summary.main, tone: 'info' },
    { key: 'sub', label: 'Subcategories', value: summary.sub, tone: 'warning' },
  ]

  return (
    <header className="catalog-workspace-header" aria-label="Categories summary">
      <div className="catalog-workspace-header__main">
        <h1>Categories</h1>
        <div className="catalog-workspace-header__metrics" aria-label="Category metrics">
          {metrics.map((metric) => (
            <span
              key={metric.key}
              className={`catalog-metric-badge catalog-metric-badge--${metric.tone}`}
            >
              {metric.value} {metric.label}
            </span>
          ))}
        </div>
      </div>

      <div className="catalog-workspace-header__actions">
        {canCreate ? (
          <button className="button button-primary" onClick={onAdd}>
            <Plus size={16} />
            Add Category
          </button>
        ) : null}
      </div>
    </header>
  )
}

function CategoryForm({
  categories,
  editingCategory,
  initialParentId = '',
  onSubmit,
  onCancel,
  isSubmitting,
}) {
  const [formData, setFormData] = useState(() => ({
    name: editingCategory?.name ?? '',
    parentId: editingCategory ? parentIdOf(editingCategory) : initialParentId,
    description: editingCategory?.description ?? '',
  }))
  const [touched, setTouched] = useState({})

  const isEditing = Boolean(editingCategory)
  const editingId = categoryIdOf(editingCategory)
  const descendantIds = editingCategory ? getDescendantIds(categories, editingId) : new Set()
  const name = clean(formData.name)
  const parentId = String(formData.parentId || '')
  const duplicateName = categories.some((category) =>
    categoryIdOf(category) !== editingId &&
    parentIdOf(category) === parentId &&
    comparable(category.name) === comparable(name),
  )
  const selfParent = isEditing && parentId && parentId === editingId
  const circularParent = isEditing && parentId && descendantIds.has(parentId)

  const errors = {
    name: !name
      ? 'Category name is required.'
      : duplicateName
        ? 'A category with this name already exists under the selected parent.'
        : '',
    parentId: selfParent
      ? 'A category cannot be its own parent.'
      : circularParent
        ? 'A category cannot be moved under one of its subcategories.'
        : '',
  }
  const isFormValid = Object.values(errors).every((value) => !value)
  const hasChanges =
    !isEditing ||
    name !== clean(editingCategory?.name) ||
    parentId !== parentIdOf(editingCategory) ||
    clean(formData.description) !== clean(editingCategory?.description)

  const parentOptions = categories
    .filter((category) => {
      const id = categoryIdOf(category)
      return id !== editingId && !descendantIds.has(id)
    })
    .map((category) => ({
      value: categoryIdOf(category),
      label: buildPath(categories, category),
    }))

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
    setTouched({ name: true, parentId: Boolean(errors.parentId) })

    if (!isFormValid || !hasChanges || isSubmitting) {
      return
    }

    onSubmit({
      name,
      parentId: parentId ? Number(parentId) : null,
      description: clean(formData.description),
    })
  }

  return (
    <form className="catalog-form" onSubmit={handleSubmit} autoComplete="off">
      <div className="catalog-form__section">
        

        <div className="form-grid">
          <InputField
            id="category-name"
            name="name"
            label="Category name"
            value={formData.name}
            onChange={handleChange}
            onBlur={handleBlur}
            error={touched.name ? errors.name : ''}
            placeholder="Enter category name"
          />

          <SearchableSelect
            id="category-parent"
            name="parentId"
            label="Parent category"
            value={formData.parentId}
            onChange={handleChange}
            onBlur={handleBlur}
            options={parentOptions}
            placeholder="No parent category"
            error={errors.parentId}
            showError={Boolean(touched.parentId && errors.parentId)}
          />

          <InputField
            id="category-description"
            name="description"
            label="Description"
            textarea
            rows={4}
            className="field--full"
            value={formData.description}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder="Optional internal description"
          />
        </div>
      </div>

      <div className="button-row catalog-form__footer">
        <button
          type="submit"
          className="button button-primary"
          disabled={!isFormValid || !hasChanges || isSubmitting}
        >
          <Save size={16} />
          {isSubmitting ? 'Saving...' : 'Save Category'}
        </button>
        <button type="button" className="button" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </button>
      </div>
    </form>
  )
}

export default function Categories() {
  const { hasPermission } = useAuth()
  const [categories, setCategories] = useState([])
  const [expandedIds, setExpandedIds] = useState(() => new Set())
  const [metrics, setMetrics] = useState({
    totalCategories: 0,
    totalSubCategories: 0,
    categoriesWithChildrenCount: 0,
  })
  const [isLoading, setIsLoading] = useState(() => !getCategories.hasCache?.())
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [formState, setFormState] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([])

  const canCreate = hasPermission('categories', 'create')
  const canEdit = hasPermission('categories', 'edit')
  const canDelete = hasPermission('categories', 'delete')

  const loadCategories = useCallback(async (options = {}) => {
    const force = Boolean(options.force)
    const shouldShowLoading = options.showLoading ?? (force || !getCategories.hasCache?.())

    if (shouldShowLoading) {
      setIsLoading(true)
    }

    setError('')

    const response = await getCategories({ force })

    if (!response.success) {
      setError(response.error || 'Unable to load categories.')
      setCategories([])
      setMetrics({
        totalCategories: 0,
        totalSubCategories: 0,
        categoriesWithChildrenCount: 0,
      })
      setIsLoading(false)
      return
    }

    const nextCategories = upsertCategories([], response.data ?? [])
    const meta = response.meta ?? {}

    setCategories(nextCategories)
    setMetrics({
      totalCategories: Number(meta.totalCategories ?? meta.TotalCategories ?? nextCategories.length),
      totalSubCategories: Number(
        meta.totalSubCategories ??
          meta.TotalSubCategories ??
          nextCategories.reduce((total, category) => total + getSubcategoryCount(category), 0),
      ),
      categoriesWithChildrenCount: Number(
        meta.categoriesWithChildrenCount ??
          meta.CategoriesWithChildrenCount ??
          nextCategories.filter(hasChildSubCategories).length,
      ),
    })
    setIsLoading(false)
  }, [])

  useEffect(() => {
    loadCategories({ showLoading: !getCategories.hasCache?.() })

    function handleCatalogUpdate(event) {
      const resource = event.detail?.resource

      if (resource === 'subCategories' || resource === 'categories') {
        loadCategories({ force: true })
      }
    }

    window.addEventListener(CATALOG_STRUCTURE_UPDATED_EVENT, handleCatalogUpdate)

    return () => {
      window.removeEventListener(CATALOG_STRUCTURE_UPDATED_EVENT, handleCatalogUpdate)
    }
  }, [loadCategories])

  const visibleRows = useMemo(
    () => buildVisibleRows(categories, expandedIds),
    [categories, expandedIds],
  )

  const selectedCategories = useMemo(() => {
    const selectedIdSet = new Set(selectedCategoryIds.map(String))
    return visibleRows.filter((category) => selectedIdSet.has(String(category.id || '')))
  }, [selectedCategoryIds, visibleRows])
  const hasSelectedCategories = selectedCategories.length > 0

  useEffect(() => {
    const visibleIdSet = new Set(visibleRows.map((category) => String(category.id || '')))
    setSelectedCategoryIds((currentValue) => currentValue.filter((id) => visibleIdSet.has(String(id))))
  }, [visibleRows])

  const summary = useMemo(() => {
    const total = Number.isFinite(metrics.totalCategories)
      ? metrics.totalCategories
      : categories.length
    const sub = Number.isFinite(metrics.totalSubCategories)
      ? metrics.totalSubCategories
      : categories.reduce((totalCount, category) => totalCount + getSubcategoryCount(category), 0)
    const withChildren = Number.isFinite(metrics.categoriesWithChildrenCount)
      ? metrics.categoriesWithChildrenCount
      : categories.filter(hasChildSubCategories).length

    return {
      total,
      main: categories.filter((category) => !parentIdOf(category)).length,
      sub,
      withChildren,
    }
  }, [categories, metrics])

  function toggleCategory(category) {
    const id = categoryIdOf(category)

    if (!hasChildSubCategories(category)) {
      return
    }

    setExpandedIds((currentValue) => {
      const nextValue = new Set(currentValue)

      if (nextValue.has(id)) {
        nextValue.delete(id)
      } else {
        nextValue.add(id)
      }

      return nextValue
    })
  }

  async function handleSubmit(values) {
    setIsSaving(true)

    const response = formState?.category
      ? await updateCategory(formState.category.id, values)
      : await createCategory(values)

    setIsSaving(false)

    if (!response.success) {
      showToast({
        type: 'error',
        title: 'Categories',
        message: response.error || 'Unable to save category.',
      })
      return
    }

    await loadCategories({ force: true })

    showToast({
      type: 'success',
      title: 'Categories',
      message: `Category ${formState?.category ? 'updated' : 'created'} successfully.`,
    })
    setFormState(null)
  }

  function handleDeleteClick(category) {
    const children = childSubCategoriesOf(category)
    const legacyChildren = getLegacyChildren(categories, categoryIdOf(category))

    if (children.length > 0 || legacyChildren.length > 0) {
      showToast({
        type: 'error',
        title: 'Categories',
        message: 'Delete or move subcategories before deleting this category.',
      })
      return
    }

    setDeleteTarget(category)
  }

  function handleBulkDeleteClick() {
    const deletableCategories = selectedCategories.filter((category) => category.rowType === 'category')

    if (deletableCategories.length !== 1 || selectedCategories.length !== 1) {
      showToast({
        type: 'error',
        title: 'Categories',
        message: 'Select one main category at a time to delete.',
      })
      return
    }

    handleDeleteClick(deletableCategories[0])
  }

  async function confirmDelete() {
    if (!deleteTarget) {
      return
    }

    const previousCategories = categories
    setCategories((currentValue) =>
      currentValue.filter((category) => categoryIdOf(category) !== categoryIdOf(deleteTarget)),
    )
    setDeleteTarget(null)

    const response = await deleteCategory(deleteTarget.id)

    if (!response.success) {
      setCategories(previousCategories)
      showToast({
        type: 'error',
        title: 'Categories',
        message: response.error || 'Unable to delete category.',
      })
      return
    }

    showToast({
      type: 'success',
      title: 'Categories',
      message: 'Category deleted successfully.',
    })
    setSelectedCategoryIds((currentValue) =>
      currentValue.filter((id) => String(id) !== String(categoryIdOf(deleteTarget))),
    )
    await loadCategories({ force: true })
  }

  const columns = [
    {
      key: 'name',
      label: 'Category Name',
      tableWidth: CATEGORY_COLUMN_WIDTHS.name,
      className: 'catalog-col-category',
      style: { width: CATEGORY_COLUMN_WIDTHS.name, minWidth: CATEGORY_COLUMN_WIDTHS.name, maxWidth: CATEGORY_COLUMN_WIDTHS.name },
      headerStyle: { width: CATEGORY_COLUMN_WIDTHS.name, minWidth: CATEGORY_COLUMN_WIDTHS.name, maxWidth: CATEGORY_COLUMN_WIDTHS.name },
      sortable: true,
      mobilePrimary: true,
      mobileLabel: 'Category',
      searchValue: (category) =>
        `${category.name} ${category.description} ${category.parentName ?? ''} ${category.categoryName ?? ''} ${buildPath(categories, category)}`,
      sortValue: (category) => category.sortPath ?? buildPath(categories, category),
      render: (category) => (
        <div
          className={`catalog-page__tree-cell ${
            category.rowType === 'subcategory' ? 'catalog-page__tree-cell--child' : ''
          }`}
          style={{ '--catalog-depth': category.depth }}
        >
          <span className="catalog-page__tree-spacer" aria-hidden="true" />
          {category.rowType === 'category' && category.hasChildren ? (
            <button
              type="button"
              className="catalog-page__tree-toggle"
              onClick={(event) => {
                event.stopPropagation()
                toggleCategory(category)
              }}
              aria-label={`${expandedIds.has(category.id) ? 'Collapse' : 'Expand'} ${category.name}`}
              title="Toggle subcategories"
            >
              {expandedIds.has(category.id) ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
          ) : (
            <span className="catalog-page__tree-toggle-placeholder" aria-hidden="true" />
          )}
          {category.rowType === 'subcategory' ? (
            <span className="catalog-page__tree-branch" aria-hidden="true" />
          ) : null}
          {category.rowType === 'subcategory' ? (
            <FileText size={16} className="catalog-page__tree-icon catalog-page__child-icon" />
          ) : (
            <Boxes size={16} className="catalog-page__tree-icon" />
          )}
          <div className="catalog-page__entity">
            <strong>{category.name}</strong>
            {category.description ? <span>{category.description}</span> : null}
          </div>
        </div>
      ),
    },
    {
      key: 'description',
      label: 'Description',
      tableWidth: 260,
      className: 'catalog-page__description-column',
      mobileDescription: true,
      render: (category) =>
        category.description ||
        (category.rowType === 'subcategory'
          ? `Nested under ${category.parentName || category.categoryName || 'parent category'}`
          : 'No description provided'),
    },
    {
      key: 'parentId',
      label: 'Parent',
      tableWidth: CATEGORY_COLUMN_WIDTHS.parentId,
      className: 'catalog-col-parent',
      style: { width: CATEGORY_COLUMN_WIDTHS.parentId, minWidth: CATEGORY_COLUMN_WIDTHS.parentId, maxWidth: CATEGORY_COLUMN_WIDTHS.parentId },
      headerStyle: { width: CATEGORY_COLUMN_WIDTHS.parentId, minWidth: CATEGORY_COLUMN_WIDTHS.parentId, maxWidth: CATEGORY_COLUMN_WIDTHS.parentId },
      mobileLabel: 'Parent',
      sortValue: (category) => buildPath(categories, category),
      render: (category) => categoryParentLabel(categories, category),
    },
    {
      key: 'childCount',
      label: 'Subcategories',
      tableWidth: CATEGORY_COLUMN_WIDTHS.childCount,
      className: 'catalog-col-subcategories',
      style: { width: CATEGORY_COLUMN_WIDTHS.childCount, minWidth: CATEGORY_COLUMN_WIDTHS.childCount, maxWidth: CATEGORY_COLUMN_WIDTHS.childCount },
      headerStyle: { width: CATEGORY_COLUMN_WIDTHS.childCount, minWidth: CATEGORY_COLUMN_WIDTHS.childCount, maxWidth: CATEGORY_COLUMN_WIDTHS.childCount },
      mobileLabel: 'Subcats',
      render: (category) =>
        category.rowType === 'subcategory' ? (
          <span className="catalog-page__muted-value">Child item</span>
        ) : (
          category.childCount
        ),
    },
    {
      key: 'status',
      label: 'Status',
      tableWidth: CATEGORY_COLUMN_WIDTHS.status,
      className: 'catalog-col-status',
      style: { width: CATEGORY_COLUMN_WIDTHS.status, minWidth: CATEGORY_COLUMN_WIDTHS.status, maxWidth: CATEGORY_COLUMN_WIDTHS.status },
      headerStyle: { width: CATEGORY_COLUMN_WIDTHS.status, minWidth: CATEGORY_COLUMN_WIDTHS.status, maxWidth: CATEGORY_COLUMN_WIDTHS.status },
      mobileStatus: true,
      sortValue: (category) => category.status ?? 'Active',
      render: (category) => (
        <StatusBadge type={String(category.status).toLowerCase() === 'inactive' ? 'critical' : 'active'}>
          {category.status || 'Active'}
        </StatusBadge>
      ),
    },
    {
      key: 'updatedAt',
      label: 'Last Updated',
      tableWidth: CATEGORY_COLUMN_WIDTHS.updatedAt,
      className: 'catalog-col-date',
      style: { width: CATEGORY_COLUMN_WIDTHS.updatedAt, minWidth: CATEGORY_COLUMN_WIDTHS.updatedAt, maxWidth: CATEGORY_COLUMN_WIDTHS.updatedAt },
      headerStyle: { width: CATEGORY_COLUMN_WIDTHS.updatedAt, minWidth: CATEGORY_COLUMN_WIDTHS.updatedAt, maxWidth: CATEGORY_COLUMN_WIDTHS.updatedAt },
      sortable: true,
      sortValue: (category) => new Date(category.updatedAt || category.createdAt || 0).getTime() || 0,
      render: (category) => formatDate(category.updatedAt || category.createdAt),
    },
    {
      key: 'actions',
      label: 'Actions',
      tableWidth: CATEGORY_COLUMN_WIDTHS.actions,
      className: 'catalog-col-actions',
      style: { width: CATEGORY_COLUMN_WIDTHS.actions, minWidth: CATEGORY_COLUMN_WIDTHS.actions, maxWidth: CATEGORY_COLUMN_WIDTHS.actions },
      headerStyle: { width: CATEGORY_COLUMN_WIDTHS.actions, minWidth: CATEGORY_COLUMN_WIDTHS.actions, maxWidth: CATEGORY_COLUMN_WIDTHS.actions },
      searchable: false,
      hideable: false,
      render: (category) => (
        <div className="catalog-page__row-actions">
          {canEdit || canDelete ? (
            <ActionMenu
              iconOnly
              className="inventory-row-action-menu"
              label={`Actions for ${category.name}`}
              actions={[
                canEdit ? {
                  key: 'edit',
                  label: 'Edit',
                  icon: Pencil,
                  onClick: () => setFormState({ category, initialParentId: '' }),
                } : null,
                canDelete ? {
                  key: 'delete',
                  label: 'Delete',
                  icon: Trash2,
                  variant: 'danger',
                  onClick: () => handleDeleteClick(category),
                } : null,
              ]}
            />
          ) : null}
        </div>
      ),
    },
  ]

  function renderCategoryMobileCard({ row }) {
    const isChild = row.rowType === 'subcategory'
    const isExpanded = expandedIds.has(row.id)
    const parentLabel = isChild
      ? row.parentName || row.categoryName || 'Parent category'
      : categories.find((item) => categoryIdOf(item) === parentIdOf(row))?.name || 'Main category'
    const description = clean(row.description) || (isChild ? `Nested under ${parentLabel}` : 'No description provided')

    return (
      <article
        className={`catalog-mobile-card ${
          isChild ? 'catalog-mobile-card--child' : ''
        } ${isExpanded ? 'catalog-mobile-card--expanded' : ''}`.trim()}
      >
        <div className="catalog-mobile-card__header">
          {row.rowType === 'category' && row.hasChildren ? (
            <button
              type="button"
              className="catalog-mobile-card__expand"
              onClick={(event) => {
                event.stopPropagation()
                toggleCategory(row)
              }}
              aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${row.name}`}
              title="Toggle subcategories"
            >
              {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
          ) : (
            <span className="catalog-mobile-card__expand catalog-mobile-card__expand--placeholder" aria-hidden="true" />
          )}

          <div className="catalog-mobile-card__identity">
            <strong>{row.name}</strong>
            {isChild ? <span>{parentLabel}</span> : null}
          </div>

          <StatusBadge type={String(row.status).toLowerCase() === 'inactive' ? 'critical' : 'active'}>
            {row.status || 'Active'}
          </StatusBadge>
        </div>

        {!isChild ? (
          <p className="catalog-mobile-card__description">{description}</p>
        ) : null}

        <dl className="catalog-mobile-card__meta">
          <div>
            <dt>Parent</dt>
            <dd>{parentLabel}</dd>
          </div>
          <div>
            <dt>Subcats</dt>
            <dd>{isChild ? 'Child item' : row.childCount}</dd>
          </div>
        </dl>

        {canEdit || canDelete ? (
          <div className="catalog-mobile-card__actions">
            <ActionMenu
              iconOnly
              className="inventory-row-action-menu"
              label={`Actions for ${row.name}`}
              actions={[
                canEdit ? {
                  key: 'edit',
                  label: 'Edit',
                  icon: Pencil,
                  onClick: () => setFormState({ category: row, initialParentId: '' }),
                } : null,
                canDelete ? {
                  key: 'delete',
                  label: 'Delete',
                  icon: Trash2,
                  variant: 'danger',
                  onClick: () => handleDeleteClick(row),
                } : null,
              ]}
            />
          </div>
        ) : null}
      </article>
    )
  }

  const selectedToolbarContent = hasSelectedCategories ? (
    <FilterBar className="catalog-table__selection-actions" ariaLabel="Selected category actions">
      <div className="catalog-selection-summary" aria-live="polite">
        <Check size={15} />
        <strong>{selectedCategories.length} selected</strong>
      </div>
      <button
        type="button"
        className="button button-secondary catalog-table__selection-button"
        onClick={() => exportCategoriesCsv(selectedCategories, categories)}
      >
        <Download size={15} />
        Export
      </button>
      <button
        type="button"
        className="button button-secondary catalog-table__selection-button"
        onClick={() => printCategories(selectedCategories, categories)}
      >
        <Printer size={15} />
        Print
      </button>
      {canDelete ? (
        <button
          type="button"
          className="button button-secondary catalog-table__selection-button catalog-table__selection-button--danger"
          onClick={handleBulkDeleteClick}
        >
          <Trash2 size={15} />
          Delete
        </button>
      ) : null}
      <button
        type="button"
        className="button button-secondary catalog-table__selection-button"
        onClick={() => setSelectedCategoryIds([])}
      >
        Clear
      </button>
    </FilterBar>
  ) : null

  return (
    <div className="page catalog-page">
      <CategoriesHeader
        canCreate={canCreate}
        summary={summary}
        onAdd={() => setFormState({ category: null, initialParentId: '' })}
      />

      {error ? (
        <StateBlock
          type="server"
          title="We could not load categories"
          message={error}
          actionLabel="Retry"
          onAction={() => loadCategories({ force: true })}
          compact
        />
      ) : null}

      <div className="card catalog-page__table-card">
        <DataTable
          className="catalog-data-table--compact"
          rows={visibleRows}
          columns={columns}
          rowClassName={(row) =>
            row.rowType === 'subcategory'
              ? 'catalog-page__row catalog-page__row--child'
              : expandedIds.has(row.id)
                ? 'catalog-page__row catalog-page__row--expanded'
                : 'catalog-page__row'
          }
          loading={isLoading}
          defaultPageSize={20}
          defaultSortKey=""
          showSearch={!hasSelectedCategories}
          defaultVisibleColumnKeys={CATEGORY_DEFAULT_COLUMNS}
          columnStorageKey={CATEGORY_COLUMNS_STORAGE_KEY}
          fitExplicitColumnsToContainer
          splitToolbar
          filterContent={selectedToolbarContent}
          searchPlaceholder="Search categories by name, parent, or description..."
          emptyMessage="No categories found."
          renderMobileCard={renderCategoryMobileCard}
          enableRowSelection
          selectedRowKeys={selectedCategoryIds}
          onSelectionChange={setSelectedCategoryIds}
          keyField="id"
        />
      </div>

      {formState ? (
        <FormModal
          title={`${formState.category ? 'Edit' : 'Create'} Category`}
          onClose={() => setFormState(null)}
          dialogClassName="catalog-category-modal"
          bodyClassName="catalog-category-modal__body"
        >
          <CategoryForm
            categories={categories}
            editingCategory={formState.category}
            initialParentId={formState.initialParentId}
            onSubmit={handleSubmit}
            onCancel={() => setFormState(null)}
            isSubmitting={isSaving}
          />
        </FormModal>
      ) : null}

      {deleteTarget ? (
        <FormModal
          title="Delete Category"
          subtitle="This removes the category from IMS."
          onClose={() => setDeleteTarget(null)}
        >
          <div className="catalog-form__delete-dialog">
            <p>
              Delete <strong>{deleteTarget.name}</strong>? Existing product references may need
              review after this change.
            </p>
            <div className="button-row">
              <button type="button" className="button button-danger" onClick={confirmDelete}>
                <Trash2 size={16} />
                Delete
              </button>
              <button type="button" className="button" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
            </div>
          </div>
        </FormModal>
      ) : null}
    </div>
  )
}
