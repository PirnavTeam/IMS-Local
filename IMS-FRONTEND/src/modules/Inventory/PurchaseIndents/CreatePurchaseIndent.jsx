import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus,
  Trash2,
  LoaderCircle,
} from 'lucide-react'
import { createPurchaseIndent, getPurchaseIndents } from '../../../api/purchaseIndentsApi'
import { showToast } from '../../../components/common/toast'
import { formatCurrency, getToday } from '../../../utils/helpers'
import './PurchaseIndents.css'

const defaultItem = {
  productId: '',
  description: '',
  hsn: '',
  uom: '',
  quantity: '1',
  unitPrice: '0',
  discount: '0',
  tax: '18',
  requiredDate: '',
  remarks: '',
}



const departmentOptions = [
  { value: 'Production', label: 'Production' },
  { value: 'Inventory', label: 'Inventory' },
  { value: 'Sales', label: 'Sales' },
  { value: 'Purchase', label: 'Purchase' },
  { value: 'Finance', label: 'Finance' },
  { value: 'Admin', label: 'Admin' },
]

const priorityOptions = [
  { value: 'Low', label: 'Low' },
  { value: 'Medium', label: 'Medium' },
  { value: 'High', label: 'High' },
]

function getDueDateFromTerms(invoiceDateStr, terms) {
  if (!invoiceDateStr) return ''
  const date = new Date(`${invoiceDateStr}T00:00:00`)
  if (Number.isNaN(date.getTime())) return invoiceDateStr

  let daysToAdd = 0
  if (terms === 'Net 15 Days') daysToAdd = 15
  else if (terms === 'Net 30 Days') daysToAdd = 30
  else if (terms === 'Net 60 Days') daysToAdd = 60
  else if (terms === 'Due on Receipt') daysToAdd = 0

  date.setDate(date.getDate() + daysToAdd)

  const yyyy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function formatVendorAddress(vendor) {
  if (!vendor) return 'No Supplier selected'
  const lines = []

  if (vendor.companyName) {
    lines.push(vendor.companyName)
  } else if (vendor.company) {
    lines.push(vendor.company)
  } else {
    lines.push(vendor.name)
  }

  if (vendor.address) {
    lines.push(vendor.address)
  } else if (Array.isArray(vendor.addresses) && vendor.addresses.length > 0) {
    const addr = vendor.addresses.find(a => String(a.addressType || a.type).toLowerCase() === 'billing') || vendor.addresses[0]
    if (addr.addressLine) {
      lines.push(addr.addressLine)
    } else if (addr.addressLine1) {
      lines.push(addr.addressLine1)
    }
  }

  const cityLine = []
  if (vendor.city) {
    cityLine.push(vendor.city)
  } else if (Array.isArray(vendor.addresses) && vendor.addresses.length > 0) {
    const addr = vendor.addresses.find(a => String(a.addressType || a.type).toLowerCase() === 'billing') || vendor.addresses[0]
    if (addr.city) cityLine.push(addr.city)
    if (addr.state) cityLine.push(addr.state)
    if (addr.pincode) cityLine.push(addr.pincode)
  }
  if (cityLine.length > 0) {
    lines.push(cityLine.join(', '))
  }

  lines.push('India')
  return lines.join('\n')
}

function convertNumberToWords(amount) {
  if (amount === 0) return 'Zero Rupees Only'

  const singleDigits = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine']
  const doubleDigits = ['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
  const tensPlace = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

  function convertLessThanThousand(num) {
    let str = ''
    if (num >= 100) {
      str += singleDigits[Math.floor(num / 100)] + ' Hundred '
      num %= 100
    }
    if (num >= 10 && num < 20) {
      str += doubleDigits[num - 10] + ' '
    } else {
      if (num >= 20) {
        str += tensPlace[Math.floor(num / 10)] + ' '
        num %= 10
      }
      if (num > 0) {
        str += singleDigits[num] + ' '
      }
    }
    return str.trim()
  }

  function convertWholeNumber(num) {
    if (num === 0) return 'Zero'
    let str = ''
    if (num >= 10000000) {
      str += convertLessThanThousand(Math.floor(num / 10000000)) + ' Crore '
      num %= 10000000
    }
    if (num >= 100000) {
      str += convertLessThanThousand(Math.floor(num / 100000)) + ' Lakh '
      num %= 100000
    }
    if (num >= 1000) {
      str += convertLessThanThousand(Math.floor(num / 1000)) + ' Thousand '
      num %= 1000
    }
    if (num > 0) {
      str += convertLessThanThousand(num)
    }
    return str.trim()
  }

  const roundedAmount = Math.round(amount * 100) / 100
  const rupees = Math.floor(roundedAmount)
  const paise = Math.round((roundedAmount - rupees) * 100)

  let result = ''
  if (rupees > 0) {
    result += convertWholeNumber(rupees) + ' Rupees'
  }
  if (paise > 0) {
    if (rupees > 0) {
      result += ' and '
    }
    result += convertWholeNumber(paise) + ' Paise'
  }

  if (result) {
    return result + ' Only'
  }
  return 'Zero Rupees Only'
}

function generateIndentNumber(indents = []) {
  const today = new Date()
  const yyyy = today.getFullYear()
  const mm = String(today.getMonth() + 1).padStart(2, '0')
  const dd = String(today.getDate()).padStart(2, '0')
  const dateString = `${yyyy}${mm}${dd}`

  const prefix = `IND-${dateString}-`

  let maxSeq = 0
  indents.forEach((ind) => {
    const num = ind.indentNumber || ind.indentNo || ''
    if (num.startsWith(prefix)) {
      const parts = num.split(prefix)
      if (parts.length > 1) {
        const seq = parseInt(parts[1], 10)
        if (!Number.isNaN(seq) && seq > maxSeq) {
          maxSeq = seq
        }
      }
    }
  })

  const nextSeq = String(maxSeq + 1).padStart(3, '0')
  return `${prefix}${nextSeq}`
}

function buildInitialDraft(initialIndentNo) {
  const today = getToday()
  return {
    vendorId: '',
    indentNo: initialIndentNo || `IND-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(Math.floor(1000 + Math.random() * 9000))}`,
    indentDate: today,
    expectedDeliveryDate: today, // Required Date
    requestedBy: '',
    department: 'Production',
    priority: 'Medium',
    approvedBy: '',
    paymentTerms: 'Net 15 Days',
    currency: 'INR - Indian Rupee',
    reference: '',
    remarks: '',
    items: [{ ...defaultItem, requiredDate: today, remarks: '' }],
  }
}

function toNumber(value) {
  const num = parseFloat(value)
  return Number.isNaN(num) ? 0 : num
}

function toApiId(value, type) {
  const num = parseInt(value, 10)
  return Number.isNaN(num) ? null : num
}

function PurchaseIndentForm({
    suppliers,
    products,
    users,
  onSubmit,
  onCancel,
  isSubmitting,
  initialIndentNo,
}) {
  const [draft, setDraft] = useState(() => buildInitialDraft(initialIndentNo))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')

  useEffect(() => {
  console.log(users);
  console.log("REQUESTED BY =", draft.requestedBy);

  if (users.length > 0) {
    console.log("FIRST USER =", users[0]);
  }
}, [users, draft.requestedBy]);

  const productOptions = useMemo(
    () => products,
    [products]
  )

  const selectedVendor = useMemo(
    () => suppliers.find((s) => String(s.supplierId) === String(draft.vendorId)),
    [draft.vendorId, suppliers]
  )

  // Dynamically update Indent No when parent sets nextIndentNo
  useEffect(() => {
    if (initialIndentNo) {
      setDraft((prev) => ({
        ...prev,
        indentNo: initialIndentNo,
      }))
    }
  }, [initialIndentNo])

  const calculatedTotals = useMemo(() => {
    let subTotal = 0
    let totalDiscount = 0
    let totalTax = 0

    const mappedItems = draft.items.map((item) => {
      const qty = toNumber(item.quantity)
      const price = toNumber(item.unitPrice)
      const discPercent = toNumber(item.discount)
      const taxPercent = toNumber(item.tax)

      const gross = qty * price
      const discAmount = gross * (discPercent / 100)
      const taxable = gross - discAmount
      const taxAmount = taxable * (taxPercent / 100)
      const rowAmount = taxable + taxAmount

      subTotal += gross
      totalDiscount += discAmount
      totalTax += taxAmount

      return {
        ...item,
        rowAmount,
      }
    })

    const grandTotal = subTotal - totalDiscount + totalTax

    return {
      items: mappedItems,
      subTotal,
      totalDiscount,
      totalTax,
      grandTotal,
    }
  }, [draft.items])

  // Count metrics for summary footer
  const totalItemsCount = draft.items.length
  const totalQuantitySum = draft.items.reduce((sum, item) => sum + toNumber(item.quantity), 0)

  function updateField(name, value) {
    setDraft((currentValue) => ({
      ...currentValue,
      [name]: value,
    }))

    setErrors((currentValue) => ({
      ...currentValue,
      [name]: '',
    }))
    setFormError('')
  }

  function handleItemProductChange(index, productId) {
    const product = productOptions.find(
  (p) => String(p.productId) === String(productId)
)

    setDraft((currentValue) => {
      const updatedItems = [...currentValue.items]
      updatedItems[index] = {
        ...updatedItems[index],
        productId,
        description: product?.description || product?.name || '',
        uom: product?.unit || 'Nos',
        unitPrice: product?.price ? String(product.price) : '0',
        hsn: product ? '84713010' : '',
        requiredDate: updatedItems[index].requiredDate || currentValue.expectedDeliveryDate || getToday(),
        remarks: updatedItems[index].remarks || '',
      }
      return {
        ...currentValue,
        items: updatedItems,
      }
    })

    setErrors((currentValue) => ({
      ...currentValue,
      [`item_${index}_productId`]: '',
      [`item_${index}_quantity`]: '',
    }))
    setFormError('')
  }

  function handleItemFieldChange(index, field, value) {
    setDraft((currentValue) => {
      const updatedItems = [...currentValue.items]
      updatedItems[index] = {
        ...updatedItems[index],
        [field]: value,
      }
      return {
        ...currentValue,
        items: updatedItems,
      }
    })

    setErrors((currentValue) => ({
      ...currentValue,
      [`item_${index}_${field}`]: '',
    }))
    setFormError('')
  }

  function handleAddItem() {
    setDraft((currentValue) => ({
      ...currentValue,
      items: [...currentValue.items, { ...defaultItem, requiredDate: currentValue.expectedDeliveryDate || getToday() }],
    }))
    setFormError('')
  }

  function handleDeleteItem(index) {
    setDraft((currentValue) => {
      let updatedItems = [...currentValue.items]
      if (updatedItems.length <= 1) {
        updatedItems = [{ ...defaultItem, requiredDate: currentValue.expectedDeliveryDate || getToday() }]
      } else {
        updatedItems.splice(index, 1)
      }
      return {
        ...currentValue,
        items: updatedItems,
      }
    })
    setFormError('')
  }

  function handleClearAll() {
    setDraft((currentValue) => ({
      ...currentValue,
      items: [{ ...defaultItem, requiredDate: currentValue.expectedDeliveryDate || getToday() }],
    }))
    setFormError('')
  }

  function validate() {
    const nextErrors = {}

    if (!draft.vendorId) {
      nextErrors.vendorId = 'Suggested supplier is required.'
    }

    if (!draft.indentNo) {
      nextErrors.indentNo = 'Purchase Indent number is required.'
    }

    if (!draft.indentDate) {
      nextErrors.indentDate = 'Indent date is required.'
    }

    if (!draft.expectedDeliveryDate) {
      nextErrors.expectedDeliveryDate = 'Required date is required.'
    }

    if (draft.expectedDeliveryDate && draft.indentDate && draft.expectedDeliveryDate < draft.indentDate) {
      nextErrors.expectedDeliveryDate = 'Required date cannot be before indent date.'
    }

    if (draft.items.length === 0 || (draft.items.length === 1 && !draft.items[0].productId)) {
      setFormError('At least one item is required in the table.')
      return false
    }

    draft.items.forEach((item, index) => {
      if (!item.productId) {
        nextErrors[`item_${index}_productId`] = 'Product is required.'
      }
      const qty = toNumber(item.quantity)
      if (qty <= 0) {
        nextErrors[`item_${index}_quantity`] = 'Qty must be > 0.'
      }
    })

    setErrors(nextErrors)
    const isValid = Object.keys(nextErrors).length === 0
    if (!isValid) {
      setFormError('Please correct the validation errors in the fields and items table.')
    }
    return isValid
  }

  // Unified Action Handler for Save Draft vs Submit
  async function handleAction(status) {
    setFormError('')

    if (!validate()) {
      return
    }

    try {
      const response = await onSubmit({
    indentDate: draft.indentDate,

    requiredDate: draft.expectedDeliveryDate,

   requestedBy: parseInt(draft.requestedBy, 10),

   departmentId: 1,

   supplierId: Number(draft.vendorId),

    approvedBy: draft.approvedBy
    ? Number(draft.approvedBy)
    : null,

    

    priority: draft.priority,

    remarks: draft.remarks,

    items: draft.items.map(item => ({
        productId: Number(item.productId),

        requiredQty: Number(item.quantity),

        unitId: 1,

        availableStock: Number(
            productOptions.find(
  p => String(p.productId) === String(item.productId)
)
                ?.stock || 0
        ),

        requiredDate: item.requiredDate,

        remarks: item.remarks
    }))
})

      if (response?.success) {
        // Handled by parent redirect
      } else {
        setFormError(response?.error || 'Purchase Indent could not be saved.')
      }
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Purchase Indent could not be saved.')
    }
  }

  return (
    <div className="indent-create-wrapper">
      {formError ? (
        <div className="message-box message-box--error" style={{ marginBottom: '20px' }} role="alert">
          {formError}
        </div>
      ) : null}

      {/* Indent Actions Header Bar */}
      <div className="indent-create-header">
        <div className="indent-create-header__title">
          <h1>Create Purchase Indent</h1>
        </div>
      </div>

      {/* Section 1: Indent Details */}
      <div className="indent-card">
        <h3 className="indent-card__title">Indent Details</h3>
        <div className="indent-details-grid">
          {/* Indent No */}
          <div className="indent-field-group">
            <label>Indent No.</label>
            <input
              type="text"
              className="indent-input"
              value={draft.indentNo}
              readOnly
              disabled
            />
          </div>

          {/* Indent Date */}
          <div className={`indent-field-group ${errors.indentDate ? 'indent-field-group--error' : ''}`}>
            <label>Indent Date <span className="required">*</span></label>
            <input
              type="date"
              className="indent-input"
              value={draft.indentDate}
              onChange={(e) => updateField('indentDate', e.target.value)}
              disabled={isSubmitting}
            />
            {errors.indentDate && <span className="indent-field-error">{errors.indentDate}</span>}
          </div>

          {/* Required Date */}
          <div className={`indent-field-group ${errors.expectedDeliveryDate ? 'indent-field-group--error' : ''}`}>
            <label>Required Date <span className="required">*</span></label>
            <input
              type="date"
              className="indent-input"
              value={draft.expectedDeliveryDate}
              onChange={(e) => updateField('expectedDeliveryDate', e.target.value)}
              disabled={isSubmitting}
            />
            {errors.expectedDeliveryDate && <span className="indent-field-error">{errors.expectedDeliveryDate}</span>}
          </div>

          {/* Request By */}
          <div className="indent-field-group">
            <label>Request By</label>
           <select
  className="indent-select"
  value={draft.requestedBy ?? ""}
  onChange={(e) => {
    const value = Number(e.target.value);

    console.log("SELECTED =", value);

    setDraft(prev => ({
      ...prev,
      requestedBy: value
    }));
  }}
>
              {users.map((user) => (
  <option key={user.id} value={user.id}>
    {user.name}
  </option>
))}
            </select>
          </div>

          {/* Department */}
          <div className="indent-field-group">
            <label>Department</label>
            <select
              className="indent-select"
              value={draft.department}
              onChange={(e) => updateField('department', e.target.value)}
              disabled={isSubmitting}
            >
              {departmentOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          {/* Suggested Supplier */}
          <div className={`indent-field-group ${errors.vendorId ? 'indent-field-group--error' : ''}`}>
            <label>Suggested Supplier <span className="required">*</span></label>
            <select
              className="indent-select"
              value={draft.vendorId}
              onChange={(e) => updateField('vendorId', e.target.value)}
              disabled={isSubmitting}
            >
              <option value="">Select supplier</option>
              {suppliers.map((s) => (
                <option
    key={s.supplierId}
    value={s.supplierId}
>{s.name}</option>
              ))}
            </select>
            {errors.vendorId && <span className="indent-field-error">{errors.vendorId}</span>}
          </div>

          {/* Priority */}
          <div className="indent-field-group">
            <label>Priority</label>
            <select
              className="indent-select"
              value={draft.priority}
              onChange={(e) => updateField('priority', e.target.value)}
              disabled={isSubmitting}
            >
              {priorityOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          {/* Approved By */}
          <div className="indent-field-group">
            <label>Approved By</label>
            <select
              className="indent-select"
              value={draft.approvedBy}
              onChange={(e) => updateField('approvedBy', e.target.value)}
              disabled={isSubmitting}
            >
              <option value="">Select approver</option>
              {users.map((user) => (
  <option
    key={user.userId}
    value={user.userId}
  >
    {user.name}
  </option>
))}
            </select>
          </div>
        </div>
      </div>

      {/* Section 2: Items Card */}
      <div className="indent-card">
        <div className="indent-items-header">
          <h3 className="indent-card__title" style={{ margin: 0 }}>Items</h3>
        </div>

        <div className="indent-items-table-wrapper">
          <table className="indent-items-table" style={{ tableLayout: 'fixed' }}>
            <thead>
              <tr>
                <th style={{ width: '55px', textAlign: 'center' }}>S.No</th>
                <th style={{ width: '25%' }}>Item Name *</th>
                <th style={{ width: '11%', textAlign: 'center' }}>Required Qty *</th>
                <th style={{ width: '9%', textAlign: 'center' }}>Unit</th>
                <th style={{ width: '13%', textAlign: 'center' }}>Available Stock</th>
                <th style={{ width: '15%' }}>Required Date</th>
                <th>Remarks</th>
                <th style={{ width: '70px', textAlign: 'center' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {draft.items.map((item, index) => {
                const matchedProduct = productOptions.find(
  (p) => String(p.productId) === String(item.productId)
)
                return (
                  <tr key={index}>
                    {/* S.No */}
                    <td className="indent-sno-col">{index + 1}</td>

                    {/* Item Name */}
                    <td>
                      <select
                        className="indent-table-input"
                        value={item.productId}
                        onChange={(e) => handleItemProductChange(index, e.target.value)}
                        disabled={isSubmitting}
                        style={{
                          borderColor: errors[`item_${index}_productId`] ? '#ef4444' : '#cbd5e1'
                        }}
                      >
                        <option value="">Select product</option>
                        {productOptions.map((p) => (
  <option
    key={p.productId}
    value={p.productId}
  >
    {p.name}
  </option>
))}
                      </select>
                    </td>

                    {/* Required Qty */}
                    <td>
                      <input
                        type="number"
                        min="1"
                        className="indent-table-input"
                        value={item.quantity}
                        onChange={(e) => handleItemFieldChange(index, 'quantity', e.target.value)}
                        disabled={isSubmitting}
                        style={{
                          borderColor: errors[`item_${index}_quantity`] ? '#ef4444' : '#cbd5e1',
                          textAlign: 'center'
                        }}
                      />
                    </td>

                    {/* Unit */}
                    <td>
                      <input
                        type="text"
                        className="indent-table-input"
                        value={matchedProduct?.unit || item.uom || 'Nos'}
                        readOnly
                        disabled
                        style={{ textAlign: 'center' }}
                      />
                    </td>

                    {/* Available Stock */}
                    <td>
                      <input
                        type="text"
                        className="indent-table-input"
                        value={matchedProduct ? String(matchedProduct.stock) : '0'}
                        readOnly
                        disabled
                        style={{ textAlign: 'center' }}
                      />
                    </td>

                    {/* Required Date */}
                    <td>
                      <input
                        type="date"
                        className="indent-table-input"
                        value={item.requiredDate || draft.expectedDeliveryDate || getToday()}
                        onChange={(e) => handleItemFieldChange(index, 'requiredDate', e.target.value)}
                        disabled={isSubmitting}
                      />
                    </td>

                    {/* Remarks */}
                    <td>
                      <input
                        type="text"
                        className="indent-table-input"
                        placeholder="Remarks"
                        value={item.remarks}
                        onChange={(e) => handleItemFieldChange(index, 'remarks', e.target.value)}
                        disabled={isSubmitting}
                      />
                    </td>

                    {/* Actions */}
                    <td style={{ textAlign: 'center' }}>
                      <button
                        type="button"
                        className="indent-row-delete-btn"
                        onClick={() => handleDeleteItem(index)}
                        disabled={isSubmitting}
                        title="Delete Row"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-start' }}>
          <button
            type="button"
            className="indent-btn indent-btn--draft"
            onClick={handleAddItem}
            disabled={isSubmitting}
            style={{ height: '36px', padding: '0 14px' }}
          >
            <Plus size={16} /> Add Item
          </button>
        </div>

        {/* Footer Summary */}
        <div className="indent-summary-row" style={{ marginTop: '16px' }}>
          <div className="indent-summary-item">
            Total Items: <strong>{totalItemsCount}</strong>
          </div>
          <div className="indent-summary-item">
            Total Quantity: <strong>{totalQuantitySum}</strong>
          </div>
        </div>
      </div>

      {/* Remarks Section */}
      <div className="indent-card">
        <h3 className="indent-card__title">Remarks / Notes</h3>
        <textarea
          className="indent-remarks-textarea"
          placeholder="Enter remarks or special instructions (optional)"
          value={draft.remarks}
          onChange={(e) => updateField('remarks', e.target.value)}
          disabled={isSubmitting}
        />
      </div>

      {/* Actions Section */}
      <div className="indent-create-actions" style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '24px' }}>
        <button
          type="button"
          className="indent-btn indent-btn--cancel"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancel
        </button>
        <button
          type="button"
          className="indent-btn indent-btn--submit"
          onClick={() => handleAction('Pending')}
          disabled={isSubmitting}
        >
          Submit
        </button>
      </div>
    </div>
  )
}

export default function CreatePurchaseIndentScreen({
    suppliers = [],
    products = [],
    users = []
}) {
  const navigate = useNavigate()
  const [isSaving, setIsSaving] = useState(false)
  const [isLoadingIndents, setIsLoadingIndents] = useState(true)
  const [nextIndentNo, setNextIndentNo] = useState('')

  useEffect(() => {
    async function loadIndents() {
      try {
       const response = await getPurchaseIndents(1, 1000)
        let indents = []
        if (response.success) {
          indents = response.data.data || []
        }
        setNextIndentNo(generateIndentNumber(indents))
      } catch {
    setNextIndentNo(generateIndentNumber([]))
} finally {
        setIsLoadingIndents(false)
      }
    }
    loadIndents()
  }, [])

  const supplierOptions = useMemo(
    () => suppliers.filter((s) => s && s.supplierId && s.name).sort((a, b) => a.name.localeCompare(b.name)),
    [suppliers]
  )

  const productOptions = useMemo(
    () =>
      products
        .filter((p) => p && (p.productId ?? p.id) && p.name)
        .map((product) => ({
          ...product,
          productId: Number(product.productId ?? product.id),
          name: product.name || `Product ${product.id ?? product.productId}`,
          sku: product.sku || product.SKU || '',
          price: Number(product.price ?? product.Price ?? 0),
          stock: Number(product.stock ?? product.Stock ?? 0),
          unit: product.unit || 'Nos',
          description: product.description || '',
        }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [products]
  )

  

  async function handleCreatePurchaseIndent(payload) {
    setIsSaving(true)

    try {

        const response = await createPurchaseIndent(payload)

        if (!response.success) {
            throw new Error(response.error)
        }

        showToast({
            type: 'success',
            title: 'Purchase Indents',
            message: 'Purchase Indent created successfully.'
        })

        navigate('/inventory/purchase-indents')

        return response
    }
    catch (error) {

        showToast({
            type: 'error',
            title: 'Purchase Indents',
            message:
                error instanceof Error
                    ? error.message
                    : 'Unable to create Purchase Indent.'
        })

        return { success: false }
    }
    finally {
        setIsSaving(false)
    }
}

  if (isLoadingIndents) {
    return (
      <div className="page sales-page sales-page--create" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '300px' }}>
        <LoaderCircle className="animate-spin" size={40} style={{ color: '#0284c7' }} />
      </div>
    )
  }



  return (
    <div className="indent-create-container">
      <PurchaseIndentForm
    users={users}
        suppliers={supplierOptions}
        onSubmit={handleCreatePurchaseIndent}
        onCancel={() => navigate('/inventory/purchase-indents')}
        isSubmitting={isSaving}
        initialIndentNo={nextIndentNo}
        products={productOptions}
      />
    </div>
  )
}
