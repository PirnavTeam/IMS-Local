import { Plus, Truck } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'

export default function SuppliersHeader({ canCreate, onAdd }) {
  return (
    <PageHeader
      icon={Truck}
      title="Suppliers"
      description="Maintain supplier profiles, sourcing contacts, and purchase dependencies."
      actions={
        canCreate ? (
          <button className="button button-primary" onClick={onAdd}>
            <Plus size={16} />
            Add Supplier
          </button>
        ) : null
      }
    />
  )
}
