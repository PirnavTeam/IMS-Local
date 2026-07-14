import { useEffect, useMemo, useState, useCallback } from 'react'
import { Package, PackageCheck, PackageX, Wrench } from 'lucide-react'
import { Header, Kpi, DataTable } from '../components/Shared'
import { money, sum, includes } from '../utils/returnsUtils'
import { damageInventory as mockDamageInventory } from '../data/returnsMockData'
import { getDamageInventoryList } from '../../../api/businessApi'
import './DamageInventory.css'

export default function DamageInventory(){
  const [damageInventory,setDamageInventory]=useState([])
  const [isLoading,setIsLoading]=useState(true)
  const [search,setSearch]=useState('')
  const [warehouse,setWarehouse]=useState('all')

  const load = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await getDamageInventoryList()
      setDamageInventory(res.success && res.data?.length ? res.data : mockDamageInventory)
    } catch (err) {
      console.error(err)
      setDamageInventory(mockDamageInventory)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const wh=useMemo(()=>[...new Set(damageInventory.map(x=>x.warehouse).filter(Boolean))],[damageInventory])
  const rows=useMemo(()=>damageInventory.filter(x=>(!search||includes(`${x.product} ${x.sku} ${x.warehouse}`,search))&&(warehouse==='all'||x.warehouse===warehouse)),[damageInventory,search,warehouse])
  const totals=useMemo(()=>({available:sum(rows,'availableStock'),damage:sum(rows,'damageStock'),repair:sum(rows,'repairStock'),scrap:sum(rows,'scrapStock'),value:sum(rows,'stockValue')}),[rows])
  
  const cols=[
    {key:'product',label:'Product',render:r=><strong>{r.product}</strong>},
    {key:'sku',label:'SKU'},
    {key:'warehouse',label:'Warehouse'},
    {key:'availableStock',label:'Available Stock'},
    {key:'damageStock',label:'Damaged Stock'},
    {key:'repairStock',label:'Repair Stock'},
    {key:'scrapStock',label:'Scrap Stock'},
    {key:'stockValue',label:'Stock Value',render:r=><span className="redm-money">{money(r.stockValue)}</span>}
  ]

  return <div className="redm-screen">
    <Header title="Damage Warehouse / Damage Inventory" subtitle="Separate buckets for available, damage, repair, and scrap stock." metrics={[{label:'Stock Value',value:money(totals.value),tone:'blue'}]}/>
    {isLoading ? (
      <div className="redm-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--muted)' }}>Loading damage inventory...</div>
    ) : (
      <>
        <section className="redm-grid redm-grid--5">
          <Kpi label="Available Stock" value={totals.available} icon={PackageCheck}/>
          <Kpi label="Damage Stock" value={totals.damage} icon={PackageX} tone="orange"/>
          <Kpi label="Repair Stock" value={totals.repair} icon={Wrench} tone="blue"/>
          <Kpi label="Scrap Stock" value={totals.scrap} icon={PackageX} tone="red"/>
          <Kpi label="Stock Value" value={money(totals.value)} icon={Package} tone="purple"/>
        </section>
        <section className="redm-card">
          <div className="redm-toolbar redm-inv-toolbar">
            <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search product, SKU, warehouse..."/>
            <select value={warehouse} onChange={e=>setWarehouse(e.target.value)}>
              <option value="all">All warehouses</option>
              {wh.map(x=><option key={x}>{x}</option>)}
            </select>
          </div>
        </section>
        <DataTable columns={cols} rows={rows}/>
      </>
    )}
  </div>
}
