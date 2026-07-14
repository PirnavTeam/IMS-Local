import { Building2, Globe, Hash, Mail, Phone, ShieldCheck, Tag, Truck } from 'lucide-react'
import ReactSelect from 'react-select'
import InputField from '../../../components/InputField'
import SearchableSelect from '../../../components/SearchableSelect'
import { emailInputProps } from '../../../validators/emailValidator'
import { phoneInputProps } from '../../../validators/phoneValidator'
import { SupplierSection } from './SupplierFormSections'

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'pending', label: 'Pending' },
]

const STATUS_SELECT_Z_INDEX = 2147483647
const STATUS_SELECT_MAX_MENU_HEIGHT = 260

const statusSelectStyles = {
  control: (base, state) => ({
    ...base,
    minHeight: 32,
    borderColor: state.selectProps['aria-invalid'] ? '#ead7da' : state.isFocused ? '#8bbaf3' : '#dfe6f0',
    borderRadius: 7,
    backgroundColor: '#fcfdff',
    boxShadow: state.isFocused
      ? '0 0 0 3px rgba(37, 99, 235, 0.085), inset 0 1px 0 rgba(15, 23, 42, 0.015)'
      : 'inset 0 1px 0 rgba(15, 23, 42, 0.015)',
    cursor: 'pointer',
    fontSize: 12.5,
    fontWeight: 520,
    lineHeight: 1.25,
    minWidth: 0,
    '&:hover': {
      borderColor: state.isFocused ? '#8bbaf3' : '#cbd6e3',
      backgroundColor: '#ffffff',
    },
  }),
  valueContainer: (base) => ({
    ...base,
    minHeight: 30,
    padding: '0 8px',
  }),
  input: (base) => ({
    ...base,
    margin: 0,
    padding: 0,
    color: '#1f2937',
  }),
  placeholder: (base) => ({
    ...base,
    color: '#8c9aad',
    fontWeight: 450,
  }),
  singleValue: (base) => ({
    ...base,
    color: '#1f2937',
    fontWeight: 520,
  }),
  indicatorsContainer: (base) => ({
    ...base,
    minHeight: 30,
  }),
  dropdownIndicator: (base, state) => ({
    ...base,
    padding: '0 8px',
    color: state.isFocused ? '#5b83c5' : '#8391a4',
    transition: 'transform 140ms ease, color 140ms ease',
    transform: state.selectProps.menuIsOpen ? 'rotate(180deg)' : 'rotate(0deg)',
    '&:hover': {
      color: '#5b83c5',
    },
  }),
  indicatorSeparator: () => ({
    display: 'none',
  }),
  menuPortal: (base) => ({
    ...base,
    position: 'fixed',
    width: base.width,
    zIndex: STATUS_SELECT_Z_INDEX,
  }),
  menu: (base) => ({
    ...base,
    width: '100%',
    zIndex: STATUS_SELECT_Z_INDEX,
    border: '1px solid #dce5ef',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 6,
    marginTop: 6,
    boxShadow: '0 10px 30px rgba(15, 23, 42, 0.12)',
    animation: 'supplier-react-select-menu-in 150ms cubic-bezier(0.2, 0, 0, 1)',
  }),
  menuList: (base) => ({
    ...base,
    maxHeight: STATUS_SELECT_MAX_MENU_HEIGHT,
    overflowY: 'auto',
    padding: 6,
    scrollBehavior: 'smooth',
    overscrollBehavior: 'contain',
  }),
  option: (base, state) => ({
    ...base,
    minHeight: 32,
    borderRadius: 8,
    padding: '7px 9px',
    backgroundColor: state.isSelected
      ? 'rgba(14, 165, 233, 0.12)'
      : state.isFocused
        ? 'rgba(14, 165, 233, 0.08)'
        : '#ffffff',
    color: state.isSelected || state.isFocused ? '#0f7594' : '#24344b',
    cursor: 'pointer',
    fontSize: 12.5,
    fontWeight: state.isSelected ? 650 : 560,
    transition: 'background-color 120ms ease, color 120ms ease',
    '&:active': {
      backgroundColor: 'rgba(14, 165, 233, 0.14)',
    },
  }),
}

export default function SupplierBasicInfoTab({
  formData,
  errors,
  touched,
  onChange,
  onBlur,
  readOnly,
  categoryOptions = [],
}) {
  const selectedStatus = STATUS_OPTIONS.find((option) => option.value === formData.status) ?? null
  const statusPortalTarget = typeof document !== 'undefined' ? document.body : undefined

  return (
    <SupplierSection
      title="Basic Information"
      description="Core vendor identity, compliance identifiers, and account status."
      className="supplier-basic-section"
    >
      <div className="form-grid supplier-form__grid">
        <InputField
          id="supplier-name"
          name="name"
          label="Supplier Name *"
          icon={Truck}
          value={formData.name}
          onChange={onChange}
          onBlur={onBlur}
          error={touched.name ? errors.name : ''}
          placeholder="Enter registered supplier name"
          helperText="Spaces, initials, periods, apostrophes, and hyphens are preserved."
          className={formData.name && !errors.name ? 'field--success' : ''}
          maxLength={120}
          disabled={readOnly}
        />
        <InputField
          id="supplier-code"
          name="supplierCode"
          label="Supplier Code *"
          icon={Hash}
          value={formData.supplierCode}
          onChange={onChange}
          onBlur={onBlur}
          placeholder="Enter supplier code"
          error={touched.supplierCode ? errors.supplierCode : ''}
          helperText="Unique internal vendor code."
          className={formData.supplierCode && !errors.supplierCode ? 'field--success' : ''}
          maxLength={40}
          disabled={readOnly}
        />
        <InputField
          id="supplier-company"
          name="companyName"
          label="Company Name"
          icon={Building2}
          value={formData.companyName}
          onChange={onChange}
          onBlur={onBlur}
          placeholder="Legal entity name"
          error={touched.companyName ? errors.companyName : ''}
          helperText="Business suffixes, periods, hyphens, and ampersands are supported."
          className={formData.companyName && !errors.companyName ? 'field--success' : ''}
          maxLength={150}
          disabled={readOnly}
        />
        <SearchableSelect
          id="supplier-category"
          name="category"
          label="Category *"
          icon={Tag}
          value={formData.category}
          onChange={onChange}
          onBlur={onBlur}
          options={categoryOptions}
          placeholder={categoryOptions.length ? 'Select category' : 'No categories available'}
          error={errors.category}
          showError={touched.category}
          className={formData.category && !errors.category ? 'field--success' : ''}
          disabled={readOnly || categoryOptions.length === 0}
        />
        <InputField
          id="supplier-gst"
          name="gstNumber"
          label="GST Number"
          icon={ShieldCheck}
          value={formData.gstNumber}
          onChange={onChange}
          onBlur={onBlur}
          placeholder="Enter GSTIN"
          error={touched.gstNumber ? errors.gstNumber : ''}
          helperText="Example: 22AAAAA0000A1Z5"
          className={formData.gstNumber && !errors.gstNumber ? 'field--success' : ''}
          maxLength={15}
          autoCapitalize="characters"
          disabled={readOnly}
        />
        <InputField
          id="supplier-pan"
          name="panNumber"
          label="PAN Number"
          icon={ShieldCheck}
          value={formData.panNumber}
          onChange={onChange}
          onBlur={onBlur}
          placeholder="Enter PAN"
          error={touched.panNumber ? errors.panNumber : ''}
          helperText="Example: ABCDE1234F."
          className={formData.panNumber && !errors.panNumber ? 'field--success' : ''}
          maxLength={10}
          autoCapitalize="characters"
          disabled={readOnly}
        />
        <InputField
          id="supplier-phone"
          name="phone"
          label="Phone *"
          icon={Phone}
          {...phoneInputProps}
          value={formData.phone}
          onChange={onChange}
          onBlur={onBlur}
          error={touched.phone ? errors.phone : ''}
          placeholder="9876543210"
          helperText="10 digits only."
          className={formData.phone && !errors.phone ? 'field--success' : ''}
          disabled={readOnly}
        />
        <InputField
          id="supplier-email"
          name="email"
          label="Email"
          icon={Mail}
          {...emailInputProps}
          value={formData.email}
          onChange={onChange}
          onBlur={onBlur}
          error={touched.email ? errors.email : ''}
          placeholder="Enter supplier email"
          helperText="Email is normalized to lowercase."
          className={formData.email && !errors.email ? 'field--success' : ''}
          disabled={readOnly}
        />
        <InputField
          id="supplier-website"
          name="website"
          label="Website"
          icon={Globe}
          value={formData.website}
          onChange={onChange}
          onBlur={onBlur}
          placeholder="Enter website URL"
          error={touched.website ? errors.website : ''}
          helperText="Domain-only entries are normalized to https://."
          className={formData.website && !errors.website ? 'field--success' : ''}
          maxLength={150}
          disabled={readOnly}
        />
        <div className={`field supplier-basic-status-select ${touched.status && errors.status ? 'field--error' : ''} ${formData.status && !errors.status ? 'field--success' : ''}`.trim()}>
          <label htmlFor="supplier-status">Status *</label>
          <ReactSelect
            inputId="supplier-status"
            instanceId="supplier-status"
            name="status"
            options={STATUS_OPTIONS}
            value={selectedStatus}
            onChange={(option) => onChange({ target: { name: 'status', value: option?.value ?? '' } })}
            onBlur={() => onBlur?.({ target: { name: 'status', value: formData.status } })}
            placeholder="Select status"
            isSearchable={false}
            isDisabled={readOnly}
            menuPortalTarget={statusPortalTarget}
            menuPosition="fixed"
            menuPlacement="bottom"
            maxMenuHeight={STATUS_SELECT_MAX_MENU_HEIGHT}
            menuShouldScrollIntoView={false}
            styles={statusSelectStyles}
            classNamePrefix="supplier-react-select"
            aria-invalid={Boolean(touched.status && errors.status)}
          />
          {touched.status && errors.status ? <span className="field-error">{errors.status}</span> : null}
        </div>
      </div>
    </SupplierSection>
  )
}
