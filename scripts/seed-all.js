import mongoose from 'mongoose'
import fs from 'fs'
import path from 'path'

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI)
    console.log('MongoDB connected for full seeding')
  } catch (err) {
    console.error('DB connection error:', err)
    process.exit(1)
  }
}

const seedAllExcel = async () => {
  await connectDB()
  const seedsDir = path.join(process.cwd(), 'scripts', 'seeds')

  // 1. Customers
  const custPath = path.join(seedsDir, 'customer.json')
  if (fs.existsSync(custPath)) {
    const data = JSON.parse(fs.readFileSync(custPath, 'utf8'))
    const Customer = mongoose.model('CustomerExcel', new mongoose.Schema({}, { strict: false, collection: 'customers' }))
    const bulk = data.filter(x => x.Name).map(x => ({
      updateOne: {
        filter: { name: x.Name },
        update: { $set: { name: x.Name, code: x.Code || '', address: x.BillingAddress || x.DeliveryAddress || '', email: x.Email || '' } },
        upsert: true
      }
    }))
    if (bulk.length) await Customer.bulkWrite(bulk)
    console.log(`Seeded ${bulk.length} customers`)
  }

  // 2. Sales Orders
  const soPath = path.join(seedsDir, 'sales_order.json')
  if (fs.existsSync(soPath)) {
    const data = JSON.parse(fs.readFileSync(soPath, 'utf8'))
    const SO = mongoose.model('SalesOrderExcel', new mongoose.Schema({}, { strict: false, collection: 'salesorders' }))
    const bulk = data.filter(x => x.Reference).map(x => ({
      updateOne: {
        filter: { soNumber: x.Reference },
        update: { $set: { soNumber: x.Reference, customerPoNumber: x.Description || '', totalAmount: x['AmountsIncludeTax'] || 0, status: 'PO_RECEIVED', createdAt: x.Date ? new Date(x.Date) : new Date() } },
        upsert: true
      }
    }))
    if (bulk.length) await SO.bulkWrite(bulk)
    console.log(`Seeded ${bulk.length} sales orders`)
  }

  // 3. Sales Invoices
  const siPath = path.join(seedsDir, 'sales_invoice.json')
  if (fs.existsSync(siPath)) {
    const data = JSON.parse(fs.readFileSync(siPath, 'utf8'))
    const SI = mongoose.model('InvoiceExcel', new mongoose.Schema({}, { strict: false, collection: 'invoices' }))
    const bulk = data.filter(x => x.Reference).map(x => ({
      updateOne: {
        filter: { invoiceNumber: x.Reference },
        update: { $set: { invoiceNumber: x.Reference, status: 'ISSUED', amount: x.TotalAmount || 0 } },
        upsert: true
      }
    }))
    if (bulk.length) await SI.bulkWrite(bulk)
    console.log(`Seeded ${bulk.length} sales invoices`)
  }

  console.log('Full Excel database sync completed.')
  process.exit(0)
}

seedAllExcel()
