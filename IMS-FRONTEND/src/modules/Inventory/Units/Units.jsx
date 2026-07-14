import { ClipboardList } from 'lucide-react'
import {
  createUnit,
  deleteUnit,
  getUnits,
  normalizeUnit,
  updateUnit,
} from '../../../api/productApi'
import ReferenceManager from './ReferenceManager'

export default function Units() {
  return (
    <ReferenceManager
      title="Units"
      subtitle="Maintain measurable units and abbreviations for inventory quantity, pricing, and reports."
      itemLabel="Unit"
      permissionKey="units"
      icon={ClipboardList}
      fetchItems={getUnits}
      createItem={createUnit}
      updateItem={updateUnit}
      deleteItem={deleteUnit}
      normalizeItem={normalizeUnit}
      hasShortName
      compactWorkspace
    />
  )
}
