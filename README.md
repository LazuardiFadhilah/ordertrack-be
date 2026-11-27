# OrderTrack Backend (API)

Professional backend service for the Order-to-Cash (O2C) management platform. Built with **Express 5**, **Mongoose 8**, and **MongoDB**, deployed via Vercel Serverless Functions.

## 🌐 Live Service Integration
- **Frontend Live Demo:** [https://ordertrack-fe.vercel.app](https://ordertrack-fe.vercel.app)

---

## 🏗️ Architecture Overview

The backend is designed for high availability and low latency using a serverless deployment paradigm:
- **API Runtime:** Express 5 running on Node.js 20+, encapsulated as Vercel Serverless Functions (`api/index.js`).
- **Database Layer:** Persistent **MongoDB** cluster accessed via **Mongoose 8** with robust connection pooling and schema validation.
- **Storage:** Integrates with **Vercel Blob** for binary attachments and document uploads.

```
┌─────────────────────────┐               ┌─────────────────────────┐               ┌─────────────────────────┐
│  Next.js 16 Frontend    │ ── REST API ──> │   Express 5 Backend     │ ── Mongoose ──> │   MongoDB Atlas DB      │
│  (ordertrack-fe)        │               │   (Vercel Serverless)   │               │   (Persistent Storage)  │
└─────────────────────────┘               └─────────────────────────┘               └─────────────────────────┘
```

---

## 🛠️ Tech Stack

- **Runtime:** Node.js 20+
- **Framework:** Express 5
- **ODM:** Mongoose 8
- **Database:** MongoDB
- **Cloud Storage:** Vercel Blob
- **Deployment:** Vercel Serverless

---

## 👥 Role Accounts & Demo Credentials

The backend supports strict Role-Based Access Control (RBAC). Database seeding scripts (`scripts/seed-users.js`) provision the following demo accounts:

| Role | Email Format | Access Scope | Password Reference |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@example.test` | Full privileges, tenant & user management | Local `.env` / Seed script |
| **Sales** | `sales@example.test` | Quotation and Sales Order management | Local `.env` / Seed script |
| **Purchasing** | `purchasing@example.test` | Purchase Orders and vendor workflows | Local `.env` / Seed script |
| **GA** (General Affairs) | `ga@example.test` | Logistics, inventory receipts, and asset tracking | Local `.env` / Seed script |
| **AR** (Accounts Receivable) | `ar@example.test` | Customer invoices and payment collections | Local `.env` / Seed script |
| **AP** (Accounts Payable) | `ap@example.test` | Vendor bills and accounts disbursement | Local `.env` / Seed script |

---

## 🔌 API Endpoints Summary

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Authenticate user credentials & issue cookie | No |
| `POST` | `/api/auth/logout` | Terminate session | Yes |
| `GET` | `/api/users` | List users in the system | Yes (Admin) |
| `GET` / `POST` | `/api/quotations` | List / Create quotations | Yes |
| `GET` / `POST` | `/api/orders` | List / Create Sales & Purchase Orders | Yes |
| `GET` / `POST` | `/api/invoices` | List / Create AR & AP invoices | Yes |
| `GET` | `/api/health` | Health check and database ping | No |

---

## 🚀 Local Development

```bash
git clone https://github.com/your-username/ordertrack-be.git
cd ordertrack-be
npm ci
npm start
```

### Database Seeding

```bash
# Seed users with password reference
SEED_PASSWORD='<local-only-password>' npm run seed:users

# Seed mock demo records (quotations, orders, catalog)
SEED_DEMO=true npm run seed:demo
```

---

## 🔒 Environment Variables

Copy `.env.example` to `.env` and configure:
```env
MONGODB_URI=mongodb+srv://...
JWT_SECRET=your-jwt-secret
```

Health check endpoint:
```bash
curl -i http://localhost:3000/api/health
```

---

## 📄 Documentation

- `docs/API.md` — Full API contracts and response schemas
- `docs/ENV.md` — Environment variables configuration and deployment guide
- `scripts/seed-users.js` — Role accounts seed runner
- `scripts/seed-demo.js` — Demo transaction seed runner
