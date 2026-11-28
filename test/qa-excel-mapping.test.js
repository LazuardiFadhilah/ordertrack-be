import assert from 'node:assert/strict';
import test from 'node:test';
import http from 'node:http';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { Types } from 'mongoose';
import { createMemoryModels } from './support/memory-model.js';
import { createApp } from '../src/app.js';

const testSettings = {
  jwtSecret: 'test-qa-secret',
  jwtExpiresIn: '1h',
  authCookieName: 'ordertrack_qa_session',
  authCookieSecure: false,
};

const password = 'password123';
const passwordHash = await bcrypt.hash(password, 4);

const users = [
  { _id: new Types.ObjectId().toString(), name: 'Admin QA', email: 'admin-qa@example.com', role: 'ADMIN', passwordHash },
  { _id: new Types.ObjectId().toString(), name: 'Sales QA', email: 'sales-qa@example.com', role: 'SALES', passwordHash },
];

const userModel = {
  findOne({ email }) {
    return {
      select() { return this; },
      lean() { return Promise.resolve(users.find(u => u.email === email) ?? null); }
    };
  },
  findById(id) {
    return {
      select() { return this; },
      lean() { return Promise.resolve(users.find(u => String(u._id) === String(id)) ?? null); }
    };
  }
};

async function login(baseUrl, email) {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200);
  return res.headers.get('set-cookie').split(';', 1)[0];
}

test('QA Suite: Sales Orders and Customers endpoints serve mapped Excel data cleanly', async () => {
  const models = createMemoryModels();
  
  const customerSeedsPath = path.join(process.cwd(), 'scripts', 'seeds', 'customer.json');
  const salesOrderSeedsPath = path.join(process.cwd(), 'scripts', 'seeds', 'sales_order.json');
  
  const rawCustomers = fs.existsSync(customerSeedsPath) 
    ? JSON.parse(fs.readFileSync(customerSeedsPath, 'utf8')).slice(0, 10) 
    : [];
  const rawSalesOrders = fs.existsSync(salesOrderSeedsPath) 
    ? JSON.parse(fs.readFileSync(salesOrderSeedsPath, 'utf8')).slice(0, 10)
    : [];

  const seededCustomers = [];
  for (const c of rawCustomers) {
    if (!c.Name) continue;
    const doc = await models.customerModel.create({
      name: c.Name,
      code: c.Code || 'CUST-EXCEL',
      address: c.BillingAddress || c.DeliveryAddress || 'Mapped Excel Address',
      contact: 'Admin - 08123456789',
      email: c.Email || 'excel@example.com',
      npwp: '012345678901234',
      npwpName: c.Name,
      taxAddress: c.BillingAddress || 'Mapped Excel Tax Address'
    });
    seededCustomers.push(doc);
  }

  if (seededCustomers.length === 0) {
    const doc = await models.customerModel.create({
      name: 'PT Excel Default Customer',
      code: 'CUST-DEF',
      address: 'Jl. Excel No 1',
      contact: 'Admin - 08123456789',
      email: 'default@example.com',
      npwp: '012345678901234',
      npwpName: 'PT Excel Default Customer',
      taxAddress: 'Jl. Excel No 1'
    });
    seededCustomers.push(doc);
  }

  for (const [idx, so] of rawSalesOrders.entries()) {
    const cust = seededCustomers[idx % seededCustomers.length];
    await models.salesOrderModel.create({
      soNumber: so.Reference || `SO-202611-${String(idx + 1).padStart(4, '0')}`,
      customerId: cust.id,
      customerName: cust.name,
      customerPoNumber: 'PO-EXCEL-001',
      salesPersonId: users[1]._id,
      salesPersonName: users[1].name,
      status: 'PO_RECEIVED',
      totalAmount: so.Amount || 1500000,
      items: [{
        sku: 'SKU-EXCEL',
        name: 'Mapped Excel Item',
        qty: 1,
        unitPrice: 1500000,
        totalPrice: 1500000
      }]
    });
  }

  const app = createApp({ userModel, ...models, settings: testSettings });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const adminCookie = await login(baseUrl, 'admin-qa@example.com');
    const salesCookie = await login(baseUrl, 'sales-qa@example.com');

    // 1. Customers Listing QA
    const custRes = await fetch(`${baseUrl}/api/customers`, { headers: { cookie: adminCookie } });
    const custJson = await custRes.json();
    assert.equal(custRes.status, 200, 'Customers endpoint returns 200 OK');
    assert.equal(custJson.success, true);
    
    const custItems = custJson.data?.items || custJson.data?.docs || custJson.data || [];
    assert.ok(Array.isArray(custItems), 'Customers list returns items array');
    assert.ok(custItems.length > 0, 'Customers list returns mapped records');
    
    const sampleCust = custItems[0];
    const sampleId = sampleCust.id || sampleCust._id;
    assert.ok(sampleId, 'Customer response has identifier');
    assert.ok(sampleCust.name, 'Customer response has name');

    // 2. Customer Detail QA
    const custDetailRes = await fetch(`${baseUrl}/api/customers/${sampleId}`, { headers: { cookie: adminCookie } });
    const custDetailJson = await custDetailRes.json();
    assert.equal(custDetailRes.status, 200, 'Customer detail returns 200 OK');

    // 3. Sales Orders Listing QA
    const soRes = await fetch(`${baseUrl}/api/sales-orders`, { headers: { cookie: salesCookie } });
    const soJson = await soRes.json();
    assert.equal(soRes.status, 200, 'Sales Orders endpoint returns 200 OK');
    assert.equal(soJson.success, true);
    
    const soItems = soJson.data?.items || soJson.data?.docs || soJson.data || [];
    assert.ok(Array.isArray(soItems), 'Sales Orders list returns items array');

    if (soItems.length > 0) {
      const sampleSO = soItems[0];
      assert.ok(sampleSO.soNumber || sampleSO.reference, 'Sales Order has reference/number');
      assert.ok(sampleSO.status, 'Sales Order has status');
    }
  } finally {
    await new Promise((resolve, reject) => server.close((err) => err ? reject(err) : resolve()));
  }
});
