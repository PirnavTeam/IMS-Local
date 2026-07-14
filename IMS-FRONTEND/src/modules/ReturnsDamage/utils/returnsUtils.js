export const money = (v) => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(Number(v||0))
export const date = (v) => v ? new Date(v).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}) : 'Not set'
export const today = () => new Date().toISOString().slice(0,10)
export const sum = (rows,key) => rows.reduce((t,r)=>t+Number(r[key]||0),0)
export const includes = (text, q) => String(text||'').toLowerCase().includes(String(q||'').trim().toLowerCase())
export const nextId = (prefix, rows) => `${prefix}-${String(rows.length+1).padStart(3,'0')}`
export const tone = (s) => {
  const v=String(s||'').toLowerCase()
  if(['pending','processing','awaiting product'].includes(v)) return 'pending'
  if(['approved','received','inspected','product received','exchange allocated'].includes(v)) return 'info'
  if(['processed','refunded','completed','active','partially used'].includes(v)) return 'success'
  if(['rejected','failed','cancelled','critical'].includes(v)) return 'danger'
  if(['major','scrap','damage claim'].includes(v)) return 'warning'
  return 'neutral'
}
