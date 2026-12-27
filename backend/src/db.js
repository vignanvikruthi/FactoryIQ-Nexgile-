const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = path.resolve(__dirname, '../data');
const UPLOADS_DIR = path.resolve(__dirname, '../uploads');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'factoryiq.db');
const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      access_level TEXT NOT NULL CHECK(access_level IN ('Administrator','Manager','Employee','Customer')),
      department TEXT NOT NULL,
      organization TEXT NOT NULL DEFAULT 'NEXGILE',
      avatar_initials TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active','Inactive')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      country TEXT NOT NULL,
      type TEXT NOT NULL,
      capacity_utilization REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Operational'
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      program TEXT NOT NULL,
      customer_org TEXT NOT NULL,
      phase TEXT NOT NULL CHECK(phase IN ('R&D','NPI','Pilot','Production','Sustaining')),
      health TEXT NOT NULL CHECK(health IN ('Green','Yellow','Red')),
      status TEXT NOT NULL CHECK(status IN ('Planning','Active','On Hold','At Risk','Completed')),
      owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      site_id INTEGER REFERENCES sites(id) ON DELETE SET NULL,
      start_date TEXT NOT NULL,
      target_end_date TEXT NOT NULL,
      progress_pct INTEGER NOT NULL DEFAULT 0,
      budget_usd REAL NOT NULL DEFAULT 0,
      spent_usd REAL NOT NULL DEFAULT 0,
      description TEXT DEFAULT '',
      tags TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS project_members (
      project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (project_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS milestones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      phase TEXT NOT NULL,
      due_date TEXT NOT NULL,
      completed_date TEXT,
      status TEXT NOT NULL CHECK(status IN ('Pending','In Progress','Completed','Delayed')),
      health TEXT NOT NULL CHECK(health IN ('Green','Yellow','Red')),
      notes TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS production_lines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      site_id INTEGER REFERENCES sites(id) ON DELETE SET NULL,
      product_family TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('Running','Idle','Maintenance','Changeover')),
      oee_pct REAL NOT NULL DEFAULT 0,
      availability_pct REAL NOT NULL DEFAULT 0,
      performance_pct REAL NOT NULL DEFAULT 0,
      quality_pct REAL NOT NULL DEFAULT 0,
      target_units_shift INTEGER NOT NULL DEFAULT 0,
      actual_units_shift INTEGER NOT NULL DEFAULT 0,
      current_wo_code TEXT DEFAULT '',
      shift TEXT NOT NULL DEFAULT 'Shift A'
    );

    CREATE TABLE IF NOT EXISTS work_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wo_number TEXT NOT NULL UNIQUE,
      project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
      line_id INTEGER REFERENCES production_lines(id) ON DELETE SET NULL,
      part_number TEXT NOT NULL,
      part_name TEXT NOT NULL,
      quantity_planned INTEGER NOT NULL,
      quantity_completed INTEGER NOT NULL DEFAULT 0,
      quantity_scrap INTEGER NOT NULL DEFAULT 0,
      priority TEXT NOT NULL CHECK(priority IN ('Low','Medium','High','Urgent')),
      status TEXT NOT NULL CHECK(status IN ('Scheduled','In Progress','Quality Hold','Completed','Cancelled')),
      due_date TEXT NOT NULL,
      assigned_to TEXT DEFAULT '',
      customer_org TEXT NOT NULL,
      notes TEXT DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS production_metrics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      metric_date TEXT NOT NULL,
      site_id INTEGER REFERENCES sites(id) ON DELETE SET NULL,
      planned_units INTEGER NOT NULL,
      actual_units INTEGER NOT NULL,
      scrap_units INTEGER NOT NULL,
      oee_pct REAL NOT NULL,
      fpy_pct REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quality_inspections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inspection_code TEXT NOT NULL UNIQUE,
      project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
      wo_number TEXT DEFAULT '',
      inspection_type TEXT NOT NULL CHECK(inspection_type IN ('Incoming','In-Process','Final','Audit')),
      part_number TEXT NOT NULL,
      lot_number TEXT NOT NULL,
      sample_size INTEGER NOT NULL,
      defects_found INTEGER NOT NULL DEFAULT 0,
      result TEXT NOT NULL CHECK(result IN ('Pass','Conditional','Fail')),
      inspector_name TEXT NOT NULL,
      inspected_at TEXT NOT NULL,
      customer_org TEXT NOT NULL,
      notes TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS ncrs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ncr_number TEXT NOT NULL UNIQUE,
      project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      severity TEXT NOT NULL CHECK(severity IN ('Critical','Major','Minor')),
      category TEXT NOT NULL,
      source TEXT NOT NULL CHECK(source IN ('Internal','Supplier','Customer')),
      status TEXT NOT NULL CHECK(status IN ('Open','Under Investigation','Containment','CAPA Assigned','Closed')),
      owner_name TEXT NOT NULL,
      root_cause TEXT DEFAULT '',
      corrective_action TEXT DEFAULT '',
      due_date TEXT NOT NULL,
      customer_org TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      country TEXT NOT NULL,
      rating REAL NOT NULL DEFAULT 4.0,
      on_time_delivery_pct REAL NOT NULL DEFAULT 95.0,
      quality_ppm INTEGER NOT NULL DEFAULT 250,
      status TEXT NOT NULL CHECK(status IN ('Approved','Conditional','Watchlist')),
      contact_email TEXT NOT NULL,
      lead_time_days INTEGER NOT NULL DEFAULT 14
    );

    CREATE TABLE IF NOT EXISTS inventory_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      site_id INTEGER REFERENCES sites(id) ON DELETE SET NULL,
      supplier_id INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
      on_hand_qty INTEGER NOT NULL DEFAULT 0,
      allocated_qty INTEGER NOT NULL DEFAULT 0,
      reorder_point INTEGER NOT NULL DEFAULT 0,
      safety_stock INTEGER NOT NULL DEFAULT 0,
      unit_cost_usd REAL NOT NULL DEFAULT 0,
      unit TEXT NOT NULL DEFAULT 'pcs',
      status TEXT NOT NULL CHECK(status IN ('In Stock','Low Stock','Critical','On Order')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS purchase_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      po_number TEXT NOT NULL UNIQUE,
      supplier_id INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
      project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
      customer_org TEXT NOT NULL,
      item_summary TEXT NOT NULL,
      total_usd REAL NOT NULL DEFAULT 0,
      order_date TEXT NOT NULL,
      eta_date TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('Draft','Issued','In Transit','Customs','Received','Delayed')),
      carrier TEXT DEFAULT '',
      tracking_number TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS service_tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_number TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL CHECK(type IN ('RMA','Warranty','Field Repair','Technical Support')),
      project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
      customer_org TEXT NOT NULL,
      product_name TEXT NOT NULL,
      serial_number TEXT NOT NULL,
      priority TEXT NOT NULL CHECK(priority IN ('Low','Medium','High','Critical')),
      status TEXT NOT NULL CHECK(status IN ('Open','Diagnosing','In Repair','Awaiting Parts','Resolved','Closed')),
      assigned_to TEXT DEFAULT '',
      warranty_status TEXT NOT NULL CHECK(warranty_status IN ('In Warranty','Extended','Out of Warranty')),
      issue_summary TEXT NOT NULL,
      resolution_notes TEXT DEFAULT '',
      turnaround_days REAL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doc_code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
      customer_org TEXT NOT NULL,
      version TEXT NOT NULL DEFAULT '1.0',
      status TEXT NOT NULL CHECK(status IN ('Draft','In Review','Approved','Obsolete')),
      uploaded_by TEXT NOT NULL,
      file_name TEXT,
      stored_name TEXT,
      file_size INTEGER DEFAULT 0,
      mime_type TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS document_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL,
      comment TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK(type IN ('alert','info','success','warning')),
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link TEXT DEFAULT '/',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

function getCustomerProjectIds(user) {
  if (!user || user.access_level !== 'Customer') return null;
  const rows = db.prepare(`
    SELECT DISTINCT p.id FROM projects p
    LEFT JOIN project_members pm ON pm.project_id = p.id
    WHERE p.customer_org = ? OR pm.user_id = ?
  `).all(user.organization, user.id);
  return rows.map((r) => r.id);
}

initSchema();

module.exports = {
  db,
  DB_PATH,
  UPLOADS_DIR,
  initSchema,
  getCustomerProjectIds,
};
