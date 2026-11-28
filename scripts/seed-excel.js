import mongoose from 'mongoose'
import fs from 'fs'
import path from 'path'

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI)
    console.log('MongoDB connected for seeding')
  } catch (err) {
    console.error('DB connection error:', err)
    process.exit(1)
  }
}

const seedExcelData = async () => {
  await connectDB()

  const seedsDir = path.join(process.cwd(), 'scripts', 'seeds')

  // Load Customers (Bulk)
  const customerPath = path.join(seedsDir, 'customer.json')
  if (fs.existsSync(customerPath)) {
    const customers = JSON.parse(fs.readFileSync(customerPath, 'utf8'))
    const Customer = mongoose.models.Customer || mongoose.model('Customer', new mongoose.Schema({}, { strict: false }))
    
    const bulkOps = customers.filter(c => c.Name).map(c => ({
      updateOne: {
        filter: { name: c.Name },
        update: {
          $set: {
            name: c.Name,
            code: c.Code || '',
            address: c.BillingAddress || c.DeliveryAddress || '',
            email: c.Email || ''
          }
        },
        upsert: true
      }
    }))
    if (bulkOps.length > 0) {
      await Customer.bulkWrite(bulkOps)
    }
    console.log(`Seeded ${bulkOps.length} customers from Excel (bulk).`)
  }

  // Load Inventory Items (Bulk Chunks)
  const invPath = path.join(seedsDir, 'inventory_items.json')
  if (fs.existsSync(invPath)) {
    const items = JSON.parse(fs.readFileSync(invPath, 'utf8'))
    const Item = mongoose.models.InventoryItem || mongoose.model('InventoryItem', new mongoose.Schema({}, { strict: false, collection: 'inventoryitems' }))
    
    const validItems = items.filter(item => item.ItemName)
    const chunkSize = 500
    for (let i = 0; i < validItems.length; i += chunkSize) {
      const chunk = validItems.slice(i, i + chunkSize)
      const bulkOps = chunk.map(item => ({
        updateOne: {
          filter: { itemCode: item.ItemCode },
          update: { $set: item },
          upsert: true
        }
      }))
      await Item.bulkWrite(bulkOps)
      console.log(`Seeded inventory items chunk ${i} to ${i + chunk.length}`)
    }
  }

  console.log('All Excel data seeding completed successfully.')
  process.exit(0)
}

seedExcelData()
