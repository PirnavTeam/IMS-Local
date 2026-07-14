import { Download, FilePlus2, ImageUp, Repeat2, SearchCheck, Undo2 } from 'lucide-react'
import { Header } from '../components/Shared'
import './CustomerPortalPlan.css'
const features=[
 ['Raise Return Request',FilePlus2,'Customer selects invoice, product, quantity, reason, and preferred resolution.'],
 ['Track Status',SearchCheck,'Customer tracks Pending, Approved, Received, Inspected, Processed, Refunded, or Completed.'],
 ['Upload Images',ImageUp,'Customer uploads product images, damage photos, invoice photo, and supporting documents.'],
 ['Choose Refund',Undo2,'Customer chooses UPI, bank transfer, wallet, cash, cheque, or store credit.'],
 ['Choose Exchange',Repeat2,'Customer chooses replacement product and accepts difference settlement.'],
 ['Download Credit Note',Download,'Customer downloads credit note PDF and views used/balance amount.'],
]
export default function CustomerPortalPlan(){
 return <div className="redm-screen">
  <Header title="Customer Portal Features" subtitle="Future customer self-service return portal plan." metrics={[{label:'Future Features',value:features.length}]}/>
  <section className="redm-grid redm-grid--3">{features.map(([title,Icon,desc])=><article className="redm-card redm-portal-card" key={title}><span><Icon size={20}/></span><h2>{title}</h2><p>{desc}</p></article>)}</section>
 </div>
}
