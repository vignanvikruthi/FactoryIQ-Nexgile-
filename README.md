# NEXGILE – FactoryIQ Manufacturing Excellence Portal

A full-stack localhost manufacturing management portal built with **React + Vite + Tailwind CSS + Recharts** on the frontend and **Node.js + Express + SQLite (`node:sqlite`)** on the backend.

## Architecture & Tech Stack
- **Frontend**: React 18, Vite 6, Tailwind CSS v4, React Router v7, Recharts, Lucide Icons
- **Backend**: Node.js (v24), Express 5 REST API, JWT authentication, bcryptjs, Multer local uploads
- **Database**: Persistent local **SQLite** database (`backend/data/factoryiq.db`) using Node's built-in `node:sqlite` (zero native C++ compilation needed, zero cloud DBs)

## Running Locally

### Option 1: Single-command production localhost mode (recommended)
```powershell
npm run build
npm start
```
Open **http://localhost:4000**

### Option 2: Dev mode (Vite HMR + Express API)
In two terminals (or via `npm run dev`):
```powershell
npm run dev:backend   # http://localhost:4000
npm run dev:frontend  # http://localhost:5173 (proxies /api -> 4000)
```

### Reset / re-seed database
```powershell
node backend/src/seed.js --force
```

## Demo Accounts
All seeded accounts share the demo password: **`FactoryIQ!2026`**

| Access Level | Role | Email | Organization |
|---|---|---|---|
| **Administrator** | Customer Success/Account Team | `admin@nexgile.com` | NEXGILE |
| **Manager** | Customer Success/Account Team | `account@nexgile.com` | NEXGILE |
| **Manager** | Production Planning | `planning@nexgile.com` | NEXGILE |
| **Employee** | Manufacturing Operations | `ops@nexgile.com` | NEXGILE |
| **Manager** | Quality Engineering | `quality@nexgile.com` | NEXGILE |
| **Employee** | Logistics/Supply Chain | `logistics@nexgile.com` | NEXGILE |
| **Employee** | Service and Repair | `service@nexgile.com` | NEXGILE |
| **Customer** | Customer Engineering | `c.eng@aerovolt.com` | AeroVolt Robotics |
| **Customer** | Customer Supply Chain | `c.supply@aerovolt.com` | AeroVolt Robotics |
| **Customer** | Customer Procurement | `c.procure@aerovolt.com` | AeroVolt Robotics |
| **Customer** | Customer Quality and Compliance | `c.quality@medisyn.com` | MediSyn Diagnostics |
| **Customer** | Customer Program/Project Management | `c.pm@medisyn.com` | MediSyn Diagnostics |
| **Customer** | Customer After-Sales/Service Chain | `c.service@aerovolt.com` | AeroVolt Robotics |

Customer accounts are strictly scoped server-side to their own organization's projects, work orders, NCRs, purchase orders, service tickets, and documents.

## Modules Included
1. **Dashboard** — Role-based KPIs, production vs plan chart, portfolio health donut, active programs, upcoming milestones, site utilization, and live alerts.
2. **Program & Project Tracking (Module A)** — Table & card portfolio views, CRUD, Green/Yellow/Red health, milestones management, owners, locations, R&D/NPI/Pilot/Production/Sustaining phases, filters, and detail drawer.
3. **Production Visibility** — Line status cards with OEE/Availability/Performance/Quality, throughput vs OEE Recharts chart, and work order scheduling/status control.
4. **Quality Management** — NCR/CAPA tracking, lot inspections, defect Pareto chart, and status workflows.
5. **Supply Chain & Materials** — Inventory health with reorder/safety stock status, purchase orders & shipment tracking, and approved supplier scorecards.
6. **After-Sales Service** — RMA returns, warranty claims, field repairs, and turnaround SLA tracking.
7. **Collaboration & Documents** — Local file uploads/downloads (`backend/uploads`), versioning metadata, and per-document review comment threads.
8. **Analytics & Reports** — Multi-chart executive analytics plus CSV report exports for projects, production, quality, and inventory.
9. **Notifications** — Operational alerts center with unread filtering and mark-read controls.
10. **User Management** — RBAC administration across all 12 roles and 4 access levels (Administrator & Manager).
11. **Settings** — Portal configuration, KPI thresholds, facility directory, and live SQLite status.
