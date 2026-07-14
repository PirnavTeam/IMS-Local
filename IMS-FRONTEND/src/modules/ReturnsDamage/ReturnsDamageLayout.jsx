import { Outlet } from 'react-router-dom'
import './ReturnsDamageLayout.css'

export default function ReturnsDamageLayout() {
  return (
    <div className="page redm-shell">
      <Outlet />
    </div>
  )
}
