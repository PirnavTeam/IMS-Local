import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { Check, Eye, MoreVertical, PackageCheck, Plus, Search, Trash2, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Header, Status, DataTable } from '../components/Shared'
import { returnStatuses, returnTypes, salesReturns as mockReturns } from '../data/returnsMockData'
import { money, date, includes } from '../utils/returnsUtils'
import { getSalesReturns, approveSalesReturn, rejectSalesReturn, processSalesReturn, deleteSalesReturn } from '../../../api/businessApi'
import { getProducts } from '../../../api/productApi'
import { getWarehouses } from '../../../api/warehousesApi'
import { showToast } from '../../../components/common/toast'
import './Returns.css'

const creators=['IMS Admin','Store Manager','Counter User','Accounts User','Service Desk']
export default function ReturnsList(){
  const [rows,setRows]=useState([])
  const [products,setProducts]=useState([])
  const [warehouses,setWarehouses]=useState([])
  const [isLoading,setIsLoading]=useState(true)
  const [openActionId,setOpenActionId]=useState(null)
  const actionsRef=useRef(null)
  const [f,setF]=useState({search:'',status:'all',type:'all',customer:'',invoice:'',product:'all',warehouse:'all',from:'',to:'',createdBy:'all'})
  const set=(k,v)=>setF(x=>({...x,[k]:v}))

  const mergeAndFilterReturns = (baseReturns) => {
    let returnsData = [...baseReturns]
    
    // 1. Filter out deleted returns
    try {
      const deletedIds = JSON.parse(localStorage.getItem('ims_local_returns_deleted') || '[]')
      returnsData = returnsData.filter(item => !deletedIds.includes(String(item.id || item.returnId)))
    } catch (e) {
      console.error(e)
    }

    // 2. Merge with local storage updates, prioritizing local updates for the same ID
    try {
      const localList = JSON.parse(localStorage.getItem('ims_local_returns') || '[]')
      const localIds = new Set(localList.map(item => String(item.id || item.returnId)))
      const filteredBase = returnsData.filter(item => !localIds.has(String(item.id || item.returnId)))
      returnsData = [...localList, ...filteredBase]
    } catch (e) {
      console.error(e)
    }
    
    return returnsData
  }

  const loadData = useCallback(async () => {
    setIsLoading(true)
    try {
      const [retRes, prodRes, whRes] = await Promise.all([
        getSalesReturns(),
        getProducts(),
        getWarehouses()
      ])
      
      let returnsData = retRes.success && retRes.data?.length ? retRes.data : mockReturns
      setRows(mergeAndFilterReturns(returnsData))
      
      if (prodRes.success) setProducts(prodRes.data || [])
      if (whRes.success) setWarehouses(whRes.data || [])
    } catch (err) {
      console.error(err)
      setRows(mergeAndFilterReturns(mockReturns))
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const updateReturnStatusLocally = (id, status) => {
    try {
      const localList = JSON.parse(localStorage.getItem('ims_local_returns') || '[]')
      const itemIdx = localList.findIndex(x => String(x.id || x.returnId) === String(id))
      if (itemIdx !== -1) {
        localList[itemIdx].status = status
        localStorage.setItem('ims_local_returns', JSON.stringify(localList))
      } else {
        const rowItem = rows.find(r => String(r.id || r.returnId) === String(id))
        if (rowItem) {
          localList.push({ ...rowItem, status })
          localStorage.setItem('ims_local_returns', JSON.stringify(localList))
        }
      }
      showToast({
        type: 'success',
        title: 'Returns & Exchanges',
        message: `[Demo/Offline Mode] Return status updated to ${status}.`
      })
      loadData()
    } catch (e) {
      console.error(e)
      showToast({
        type: 'error',
        title: 'Returns & Exchanges',
        message: 'Failed to update status locally.'
      })
    }
  }

  const deleteReturnLocally = (id) => {
    try {
      const deletedIds = JSON.parse(localStorage.getItem('ims_local_returns_deleted') || '[]')
      if (!deletedIds.includes(String(id))) {
        deletedIds.push(String(id))
        localStorage.setItem('ims_local_returns_deleted', JSON.stringify(deletedIds))
      }
      const localList = JSON.parse(localStorage.getItem('ims_local_returns') || '[]')
      const updatedLocal = localList.filter(x => String(x.id || x.returnId) !== String(id))
      localStorage.setItem('ims_local_returns', JSON.stringify(updatedLocal))
      showToast({
        type: 'success',
        title: 'Returns & Exchanges',
        message: `[Demo/Offline Mode] Return deleted.`
      })
      loadData()
    } catch (e) {
      console.error(e)
      showToast({
        type: 'error',
        title: 'Returns & Exchanges',
        message: 'Failed to delete return locally.'
      })
    }
  }

  const handleApprove = async (id) => {
    if (window.confirm('Approve return?')) {
      try {
        const res = await approveSalesReturn(id)
        if (res.success) {
          loadData()
        } else {
          updateReturnStatusLocally(id, 'Approved')
        }
      } catch (err) {
        console.error(err)
        updateReturnStatusLocally(id, 'Approved')
      }
    }
  }

  const handleReject = async (id) => {
    if (window.confirm('Reject return?')) {
      try {
        const res = await rejectSalesReturn(id)
        if (res.success) {
          loadData()
        } else {
          updateReturnStatusLocally(id, 'Rejected')
        }
      } catch (err) {
        console.error(err)
        updateReturnStatusLocally(id, 'Rejected')
      }
    }
  }

  const handleProcess = async (id) => {
    if (window.confirm('Process return?')) {
      try {
        const res = await processSalesReturn(id)
        if (res.success) {
          loadData()
        } else {
          updateReturnStatusLocally(id, 'Processed')
        }
      } catch (err) {
        console.error(err)
        updateReturnStatusLocally(id, 'Processed')
      }
    }
  }

  const del = async (id) => {
    if (window.confirm(`Delete return ${id}?`)) {
      try {
        const res = await deleteSalesReturn(id)
        if (res.success) {
          try {
            const localList = JSON.parse(localStorage.getItem('ims_local_returns') || '[]')
            const updatedLocal = localList.filter(x => String(x.id || x.returnId) !== String(id))
            localStorage.setItem('ims_local_returns', JSON.stringify(updatedLocal))
          } catch (e) {}
          loadData()
        } else {
          deleteReturnLocally(id)
        }
      } catch (err) {
        console.error(err)
        deleteReturnLocally(id)
      }
    }
  }

  useEffect(()=>{
    const close=(event)=>{
      if(actionsRef.current && !actionsRef.current.contains(event.target)) setOpenActionId(null)
    }
    document.addEventListener('mousedown',close)
    return ()=>document.removeEventListener('mousedown',close)
  },[])

  const filtered=useMemo(()=>rows.filter(r=>{
    const text=`${r.id} ${r.customer} ${r.invoiceNumber || r.invoiceId || r.invoice} ${r.returnType} ${r.status} ${r.reason} ${r.createdBy}`
    const d=new Date(r.createdAt || r.createdDate).getTime()
    return (!f.search||includes(text,f.search))&&(f.status==='all'||r.status===f.status)&&(f.type==='all'||r.returnType===f.type)&&(!f.customer||includes(r.customer,f.customer))&&(!f.invoice||includes(r.invoiceNumber || r.invoiceId || r.invoice,f.invoice))&&(f.product==='all'||r.items?.some(l=>String(l.productId)===String(f.product)))&&(f.warehouse==='all'||r.warehouseId===f.warehouse)&&(f.createdBy==='all'||r.createdBy===f.createdBy)&&(!f.from||d>=new Date(f.from).getTime())&&(!f.to||d<=new Date(f.to).getTime())
  }),[rows,f])

  const cols=[
    {key:'id',label:'Return Reference',render:r=><><strong>{r.returnNumber || r.id}</strong><div className="redm-muted">{r.reason}</div></>},
    {key:'customer',label:'Customer'},
    {key:'invoice',label:'Invoice',render:r=>r.invoiceNumber || r.invoiceId || r.invoice},
    {key:'productCount',label:'Product Count',render:r=>r.items?.length ?? r.productCount},
    {key:'returnType',label:'Return Type'},
    {key:'status',label:'Status',render:r=><Status>{r.status}</Status>},
    {key:'warehouse',label:'Warehouse'},
    {key:'returnValue',label:'Return Value',render:r=><span className="redm-money">{money(r.totalAmount ?? r.returnValue)}</span>},
    {key:'createdDate',label:'Created Date',render:r=>date(r.createdAt ?? r.createdDate)},
    {key:'actions',label:'Actions',render:r=><div className="redm-actions" ref={openActionId===r.id?actionsRef:null}><button type="button" className="redm-iconbtn redm-actions__trigger" onClick={()=>setOpenActionId(id=>id===r.id?null:r.id)} title="More actions" aria-label={`Open actions for ${r.id}`}><MoreVertical size={15}/></button>{openActionId===r.id&&<div className="redm-actions__menu"><Link to={`/extra/returns/returns/${r.id}`} onClick={()=>setOpenActionId(null)}><Eye size={15}/>View</Link><button type="button" disabled={r.status!=='Pending'} onClick={()=>{handleApprove(r.id);setOpenActionId(null)}}><Check size={15}/>Approve</button><button type="button" disabled={r.status!=='Pending'} onClick={()=>{handleReject(r.id);setOpenActionId(null)}}><X size={15}/>Reject</button><button type="button" disabled={!['Approved','Inspected','Received'].includes(r.status)} onClick={()=>{handleProcess(r.id);setOpenActionId(null)}}><PackageCheck size={15}/>Process</button><button type="button" onClick={()=>{del(r.id);setOpenActionId(null)}}><Trash2 size={15}/>Delete</button></div>}</div>}
  ]

  return <div className="redm-screen">
    <Header title="Main Returns Listing" subtitle="Search, filter, approve, reject, process, and delete returns." metrics={[{label:'Total',value:rows.length},{label:'Visible',value:filtered.length,tone:'blue'},{label:'Pending',value:rows.filter(r=>r.status==='Pending').length,tone:'orange'}]} actions={<Link className="redm-btn redm-btn--primary" to="/extra/returns/create"><Plus size={15}/>Create Return</Link>}/>
    {isLoading ? (
      <div style={{ padding: '24px', textAlign: 'center', color: 'var(--muted)' }}>Loading returns from API...</div>
    ) : (
      <>
        <section className="redm-card"><div className="redm-toolbar redm-list-toolbar">
          <label className="redm-search"><Search size={15}/><input value={f.search} onChange={e=>set('search',e.target.value)} placeholder="Search return, customer, invoice..."/></label>
          <select value={f.status} onChange={e=>set('status',e.target.value)}><option value="all">All statuses</option>{returnStatuses.map(x=><option key={x}>{x}</option>)}</select>
          <select value={f.type} onChange={e=>set('type',e.target.value)}><option value="all">All return types</option>{returnTypes.map(x=><option key={x}>{x}</option>)}</select>
          <input value={f.customer} onChange={e=>set('customer',e.target.value)} placeholder="Customer"/>
          <input value={f.invoice} onChange={e=>set('invoice',e.target.value)} placeholder="Invoice"/>
          <select value={f.product} onChange={e=>set('product',e.target.value)}><option value="all">All products</option>{products.map((p, index)=><option key={p.id || p.productId || index} value={p.id || p.productId}>{p.name}</option>)}</select>
          <select value={f.warehouse} onChange={e=>set('warehouse',e.target.value)}><option value="all">All warehouses</option>{warehouses.map((w, index)=><option key={w.id || w.warehouseId || index} value={w.id || w.warehouseId}>{w.name}</option>)}</select>
          <input type="date" value={f.from} onChange={e=>set('from',e.target.value)}/><input type="date" value={f.to} onChange={e=>set('to',e.target.value)}/>
          <select value={f.createdBy} onChange={e=>set('createdBy',e.target.value)}><option value="all">All creators</option>{creators.map(x=><option key={x}>{x}</option>)}</select>
        </div></section>
        <DataTable columns={cols} rows={filtered}/>
      </>
    )}
  </div>
}
