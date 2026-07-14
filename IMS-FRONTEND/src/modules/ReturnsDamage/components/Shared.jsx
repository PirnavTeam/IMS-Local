import './Shared.css'
import { tone, money } from '../utils/returnsUtils'

export function Header({ title, subtitle, metrics=[], actions }) {
  return <header className="redm-head">
    <div className="redm-head__top">
      <div className="redm-head__copy">
        <div className="redm-head__title-line">
          <h1>{title}</h1>
          {!!metrics.length && (
            <div className="redm-head__metrics">
              {metrics.map(m=><span key={m.label} className={`redm-badge redm-badge--${m.tone||'green'}`}><strong>{m.value}</strong>{m.label}</span>)}
            </div>
          )}
        </div>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="redm-head__actions">{actions}</div>}
    </div>
  </header>
}
export function Status({ children }) { return <span className={`redm-status redm-status--${tone(children)}`}>{children}</span> }
export function Field({ label, error, children, full=false }) { return <label className={`redm-field ${full?'redm-field--full':''}`}><span>{label}</span>{children}{error&&<em>{error}</em>}</label> }
export function Kpi({ label, value, icon:Icon, tone='green', hint }) {
  return <article className={`redm-kpi redm-kpi--${tone}`}><span className="redm-kpi__icon">{Icon&&<Icon size={18}/>}</span><div><small>{label}</small><strong>{value}</strong>{hint&&<em>{hint}</em>}</div></article>
}
export function Chart({ title, data, currency=false }) {
  const max=Math.max(...data.map(x=>Number(x[1]||0)),1)
  return <article className="redm-chart"><header><h3>{title}</h3><span>{data.length} points</span></header><div className="redm-chart__rows">{data.map(([l,v])=><div key={l}><span>{l}</span><b><i style={{width:`${Math.max(Number(v)/max*100,6)}%`}}/></b><strong>{currency?money(v):v}</strong></div>)}</div></article>
}
export function DataTable({ columns, rows, empty='No records found' }) {
  return <div className="redm-tablewrap"><table className="redm-table"><thead><tr>{columns.map(c=><th key={c.key}>{c.label}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={r.id||i}>{columns.map(c=><td key={c.key}>{c.render?c.render(r,i):r[c.key]}</td>)}</tr>)}</tbody></table>{!rows.length&&<div className="redm-empty">{empty}</div>}</div>
}
export function Workflow({ steps }) {
  return <div className="redm-flow">{steps.map((s,i)=><div key={s.title||i} className="redm-flow__step"><span>{i+1}</span><div><strong>{s.title}</strong><p>{s.value||s.description}</p>{s.date&&<small>{s.date}</small>}</div></div>)}</div>
}
