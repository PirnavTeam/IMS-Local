import { Package } from 'lucide-react'
import {
  createBrand,
  deleteBrand,
  getBrands,
  normalizeBrand,
  updateBrand,
} from '../../../api/productApi'
import ReferenceManager from './ReferenceManager'

export default function Brands() {
  return (
    <ReferenceManager
      title="Brands"
      subtitle="Manage product brands used across catalog, stock, purchasing, and sales workflows."
      itemLabel="Brand"
      permissionKey="brands"
      icon={Package}
      fetchItems={getBrands}
      createItem={createBrand}
      updateItem={updateBrand}
      deleteItem={deleteBrand}
      normalizeItem={normalizeBrand}
      hasDescription
      compactWorkspace
    />
  )
}
