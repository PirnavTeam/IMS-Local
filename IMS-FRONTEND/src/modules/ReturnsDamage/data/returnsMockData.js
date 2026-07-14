export const returnTypes = ['Refund','Exchange','Replacement','Credit Note','Damage Claim','Warranty Claim']
export const returnStatuses = ['Pending','Approved','Rejected','Awaiting Product','Received','Inspected','Processed','Refunded','Completed','Cancelled']
export const returnReasons = ['Damaged Product','Wrong Product','Wrong Size','Color Mismatch','Quality Issue','Defective','Customer Not Interested','Warranty Claim','Other']
export const productConditions = ['Good','Opened','Damaged','Defective','Repairable','Scrap']
export const damageTypes = ['Physical Damage','Broken','Cracked','Missing Parts','Water Damage','Electrical Fault']
export const damageSeverities = ['Minor','Medium','Major','Critical']
export const damageActions = ['Return To Stock','Repair','Vendor Return','Scrap','Warranty Claim']
export const refundMethods = ['Cash','Bank Transfer','UPI','Cheque','Wallet','Store Credit']
export const refundStatuses = ['Pending','Processing','Completed','Failed','Cancelled']
export const exchangeStatuses = ['Pending','Approved','Product Received','Inspection','Exchange Allocated','Payment Adjustment','Completed']

export const customers = [
  { id:'CUST-001', name:'Aarav Retail Pvt Ltd' },
  { id:'CUST-002', name:'Megha Electronics' },
  { id:'CUST-003', name:'Sri Lakshmi Traders' },
  { id:'CUST-004', name:'Urban Home Stores' },
]
export const warehouses = [
  { id:'WH-HYD', name:'Main Warehouse - Hyderabad' },
  { id:'WH-BLR', name:'South Distribution - Bengaluru' },
  { id:'WH-VJA', name:'Coastal Warehouse - Vijayawada' },
]
export const products = [
  { id:'PRD-001', sku:'IP17PM-256', name:'iPhone 17 Pro Max', brand:'Apple', category:'Mobiles', price:180000, stock:18 },
  { id:'PRD-002', sku:'SS26U-512', name:'Samsung S26 Ultra', brand:'Samsung', category:'Mobiles', price:185000, stock:22 },
  { id:'PRD-003', sku:'WB-1000', name:'Water Bottle', brand:'AquaPlus', category:'Home', price:450, stock:32 },
  { id:'PRD-004', sku:'HP-LAP-I7', name:'HP Pavilion i7 Laptop', brand:'HP', category:'Computers', price:78000, stock:12 },
  { id:'PRD-005', sku:'BT-SPK-20W', name:'Bluetooth Speaker 20W', brand:'Boat', category:'Audio', price:2499, stock:66 },
]
export const invoices = [
  { id:'INV-1001', customerId:'CUST-001', customerName:'Aarav Retail Pvt Ltd', warehouseId:'WH-HYD', invoiceValue:180000, paidAmount:180000, outstanding:0, lines:[{productId:'PRD-001', productName:'iPhone 17 Pro Max', invoiceQty:1, unitPrice:180000}] },
  { id:'INV-1002', customerId:'CUST-002', customerName:'Megha Electronics', warehouseId:'WH-BLR', invoiceValue:185000, paidAmount:180000, outstanding:5000, lines:[{productId:'PRD-002', productName:'Samsung S26 Ultra', invoiceQty:1, unitPrice:185000}] },
  { id:'INV-1003', customerId:'CUST-003', customerName:'Sri Lakshmi Traders', warehouseId:'WH-VJA', invoiceValue:22500, paidAmount:20000, outstanding:2500, lines:[{productId:'PRD-003', productName:'Water Bottle', invoiceQty:50, unitPrice:450}] },
  { id:'INV-1004', customerId:'CUST-004', customerName:'Urban Home Stores', warehouseId:'WH-HYD', invoiceValue:80499, paidAmount:80499, outstanding:0, lines:[{productId:'PRD-004', productName:'HP Pavilion i7 Laptop', invoiceQty:1, unitPrice:78000},{productId:'PRD-005', productName:'Bluetooth Speaker 20W', invoiceQty:1, unitPrice:2499}] },
]
export const salesReturns = [
  { id:'RET-001', customerId:'CUST-001', customer:'Aarav Retail Pvt Ltd', invoice:'INV-1001', productCount:1, returnType:'Exchange', status:'Pending', warehouse:'Main Warehouse - Hyderabad', warehouseId:'WH-HYD', returnValue:180000, invoiceValue:180000, paidAmount:180000, outstanding:0, creditNote:0, refundAmount:0, balanceAdjustment:5000, reason:'Customer wants model change', createdDate:'2026-06-12', createdBy:'IMS Admin', approvedBy:'', rejectedBy:'', processedBy:'', refundedBy:'' },
  { id:'RET-002', customerId:'CUST-003', customer:'Sri Lakshmi Traders', invoice:'INV-1003', productCount:1, returnType:'Damage Claim', status:'Inspected', warehouse:'Coastal Warehouse - Vijayawada', warehouseId:'WH-VJA', returnValue:1800, invoiceValue:22500, paidAmount:20000, outstanding:2500, creditNote:0, refundAmount:0, balanceAdjustment:1800, reason:'Damaged Product', createdDate:'2026-06-10', createdBy:'Store Manager', approvedBy:'IMS Admin', rejectedBy:'', processedBy:'', refundedBy:'' },
  { id:'RET-003', customerId:'CUST-004', customer:'Urban Home Stores', invoice:'INV-1004', productCount:2, returnType:'Refund', status:'Processed', warehouse:'Main Warehouse - Hyderabad', warehouseId:'WH-HYD', returnValue:80499, invoiceValue:80499, paidAmount:80499, outstanding:0, creditNote:0, refundAmount:80499, balanceAdjustment:0, reason:'Quality Issue', createdDate:'2026-06-08', createdBy:'Counter User', approvedBy:'IMS Admin', rejectedBy:'', processedBy:'Warehouse Lead', refundedBy:'' },
  { id:'RET-004', customerId:'CUST-002', customer:'Megha Electronics', invoice:'INV-1002', productCount:1, returnType:'Credit Note', status:'Completed', warehouse:'South Distribution - Bengaluru', warehouseId:'WH-BLR', returnValue:5000, invoiceValue:185000, paidAmount:180000, outstanding:5000, creditNote:5000, refundAmount:0, balanceAdjustment:0, reason:'Price adjustment after return', createdDate:'2026-05-28', createdBy:'Accounts User', approvedBy:'Finance Manager', rejectedBy:'', processedBy:'IMS Admin', refundedBy:'' },
]
export const returnItems = {
  'RET-001':[{product:'iPhone 17 Pro Max', qty:1, price:180000, total:180000, condition:'Opened'}],
  'RET-002':[{product:'Water Bottle', qty:4, price:450, total:1800, condition:'Damaged'}],
  'RET-003':[{product:'HP Pavilion i7 Laptop', qty:1, price:78000, total:78000, condition:'Defective'},{product:'Bluetooth Speaker 20W', qty:1, price:2499, total:2499, condition:'Good'}],
  'RET-004':[{product:'Samsung S26 Ultra', qty:1, price:5000, total:5000, condition:'Good'}],
}
export const inventoryImpact = {
  'RET-001':{stockBefore:18, returnedQty:1, stockAdded:0, stockAfter:18, warehouse:'Main Warehouse - Hyderabad'},
  'RET-002':{stockBefore:32, returnedQty:4, stockAdded:0, stockAfter:32, warehouse:'Coastal Warehouse - Vijayawada'},
  'RET-003':{stockBefore:12, returnedQty:2, stockAdded:1, stockAfter:13, warehouse:'Main Warehouse - Hyderabad'},
  'RET-004':{stockBefore:22, returnedQty:1, stockAdded:1, stockAfter:23, warehouse:'South Distribution - Bengaluru'},
}
export const exchanges = [
  { id:'EXC-001', returnReference:'RET-001', customer:'Aarav Retail Pvt Ltd', oldProduct:'iPhone 17 Pro Max', oldQty:1, oldValue:180000, oldStatus:'Returned', newProduct:'Samsung S26 Ultra', newQty:1, newPrice:185000, status:'Pending', createdDate:'2026-06-12' },
]
export const damageAssessments = [
  { id:'DMG-001', returnReference:'RET-002', product:'Water Bottle', sku:'WB-1000', damageType:'Cracked', severity:'Major', action:'Scrap', assessedBy:'Quality Inspector', date:'2026-06-11' },
]
export const damageInventory = [
  { id:'DI-001', product:'Water Bottle', sku:'WB-1000', warehouse:'Coastal Warehouse - Vijayawada', availableStock:32, damageStock:4, repairStock:2, scrapStock:1, stockValue:4050 },
  { id:'DI-002', product:'HP Pavilion i7 Laptop', sku:'HP-LAP-I7', warehouse:'Main Warehouse - Hyderabad', availableStock:12, damageStock:1, repairStock:1, scrapStock:0, stockValue:156000 },
  { id:'DI-003', product:'Bluetooth Speaker 20W', sku:'BT-SPK-20W', warehouse:'Main Warehouse - Hyderabad', availableStock:66, damageStock:3, repairStock:1, scrapStock:2, stockValue:14994 },
]
export const inspections = [
  { id:'INSP-001', returnReference:'RET-002', inspector:'Quality Inspector', inspectionDate:'2026-06-11', productCondition:'Damaged', decision:'Partial Approve', finalAction:'Move to Damage Stock', remarks:'Four bottles cracked in transit.' },
]
export const creditNotes = [
  { id:'CN-001', customer:'Megha Electronics', returnReference:'RET-004', amount:5000, status:'Active', usedAmount:2000, remainingAmount:3000, createdDate:'2026-05-28' },
]
export const refunds = [
  { id:'RF-001', referenceNumber:'UTR-935821', returnReference:'RET-003', customer:'Urban Home Stores', method:'Bank Transfer', refundDate:'2026-06-10', amount:80499, status:'Processing' },
]
export const charts = {
  monthly:[['Jan',16],['Feb',19],['Mar',21],['Apr',17],['May',28],['Jun',44]],
  reasons:[['Damaged',34],['Wrong Product',18],['Quality',22],['Not Interested',12],['Warranty',14]],
  damage:[['Cracked',10],['Electrical',6],['Broken',9],['Water',4]],
  refund:[['W1',28000],['W2',43000],['W3',65000],['W4',78000]],
  exchange:[['W1',6],['W2',8],['W3',7],['W4',11]],
  value:[['Jan',75000],['Feb',92000],['Mar',118000],['Apr',98000],['May',138000],['Jun',456000]],
}
export const reportRows = {
  returnsByProduct:[['iPhone 17 Pro Max',18,3240000],['Water Bottle',42,18900],['Bluetooth Speaker 20W',21,52479]],
  returnsByCustomer:[['Aarav Retail Pvt Ltd',24,402000],['Urban Home Stores',17,165000],['Sri Lakshmi Traders',14,62500]],
  damageReports:[['Damage Stock Value',11,175044],['Repair Cost',4,28000],['Scrap Cost',3,8450]],
  exchangeReports:[['Exchange Requests',32,620000],['Exchange Revenue Impact',14,78000],['Top Exchanged Products',8,412000]],
}
