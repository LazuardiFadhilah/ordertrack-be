import mongoose from 'mongoose'
import fs from 'fs'
import path from 'path'

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI)
    console.log('MongoDB connected for proper Excel mapping')
  } catch (err) {
    console.error('DB connection error:', err)
    process.exit(1)
  }
}

const mapAndSeedExcel = async () => {
  await connectDB()
  const seedsDir = path.join(process.cwd(), 'scripts', 'seeds')

  // Get a default sales user for mapping
  const user = await mongoose.connection.db.collection('users').findOne({ role: 'SALES' })
  const salesId = user ? user._id : new mongoose.Types.ObjectId()
  const salesName = user ? user.name : 'Sales Dummy'

  // Load Customers map: Name -> ObjectId
  const custPath = path.join(seedsDir, 'customer.json')
  const customerMap = new Map()
  if (fs.existsSync(custPath)) {
    const rawCusts = JSON.parse(fs.readFileSync(custPath, 'utf8'))
    const Customer = mongoose.connection.db.collection('customers')
    for (const c of rawCusts) {
      if (!c.Name) continue
      let doc = await Customer.findOne({ name: c.Name })
      if (!doc) {
        const res = await Customer.insertOne({
          name: c.Name,
          code: c.Code || 'CUST-' + Math.floor(Math.random()*1000),
          address: c.BillingAddress || c.DeliveryAddress || '-',
          email: c.Email || 'client@example.com'
        })
        customerMap.set(c.Name, res.insertedId)
      } else {
        customerMap.set(c.Name, doc._id)
      }
    }
    console.log(`Mapped ${customerMap.size} customers`)
  }

  // Load Sales Orders from Excel and transform to valid Schema
  const soPath = path.join(seedsDir, 'sales_order.json')
  if (fs.existsSync(soPath)) {
    const rawSOs = JSON.parse(fs.readFileSync(soPath, 'utf8'))
    const SalesOrder = mongoose.connection.db.collection('salesorders')
    
    let count = 0
    for (const so of rawSOs) {
      const soNumber = so.Reference
      if (!soNumber) continue

      // Resolve customer ID
      let customerId = customerMap.values().next().value
      if (so.Customer && customerMap.has(so.Customer)) {
        customerId = customerMap.get(so.Customer)
      }

      // Build items array from Excel lines if available
      const items = []
      for (let i = 1; i <= 5; i++) {
        const itemKey = `Lines.${i}.Item`
        const descKey = `Lines.${i}.LineDescription`
        const qtyKey = `Lines.${i}.Qty`
        const priceKey = `Lines.${i}.SalesUnitPrice`

        if (so[itemKey] || so[descKey]) {
          items.push({
            sku: String(so[itemKey] || 'SKU-GEN'),
            name: String(so[descKey] || so[itemKey] || 'General Item'),
            qtyOrdered: Number(so[qtyKey]) || 1,
            qtyReceived: 0,
            qtyShipped: 0,
            qtyInvoiced: 0,
            unitPrice: Number(so[priceKey]) || 100000
          })
        }
      }

      if (items.length === 0) {
        items.push({
          sku: 'SKU-STANDARD',
          name: so.Description || 'Standard Lab / Medical Item',
          qtyOrdered: 1,
          qtyReceived: 0,
          qtyShipped: 0,
          qtyInvoiced: 0,
          unitPrice: 500000
        })
      }

      const totalAmount = items.reduce((sum, item) => sum + (item.qtyOrdered * item.unitPrice), 0)

      await SalesOrder.updateOne(
        { soNumber },
        {
          $set: {
            soNumber,
            customerPoNumber: so.Description || 'PO-' + soNumber,
            customerId: customerId || new mongoose.Types.ObjectId(),
            customerName: so.Customer || 'Client',
            quotationId: new mongoose.Types.ObjectId(),
            quotationNumber: 'QT-' + soNumber,
            salesId,
            salesName,
            items,
            totalAmount,
            status: 'PO_RECEIVED',
            createdAt: so.Date ? new Date(so.Date) : new Date(),
            updatedAt: new Date()
          }
        },
        { upsert: true }
      )
      count++
    }
    console.log(`Successfully mapped & seeded ${count} Sales Orders from Excel into correct Mongoose schema!`)
  }

  process.exit(0)
}

mapAndSeedExcel()
