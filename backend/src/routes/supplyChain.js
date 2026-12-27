const express = require('express');
const { db } = require('../db');
const { requireAuth, requireInternal, pushNotification } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  const isCustomer = req.user.access_level === 'Customer';
  const org = req.user.organization;

  const suppliers = db.prepare('SELECT * FROM suppliers ORDER BY rating DESC').all();
  const inventory = db.prepare(`
    SELECT inv.*, s.code as site_code, s.name as site_name, sup.name as supplier_name
    FROM inventory_items inv
    LEFT JOIN sites s ON s.id = inv.site_id
    LEFT JOIN suppliers sup ON sup.id = inv.supplier_id
    ORDER BY CASE inv.status WHEN 'Critical' THEN 1 WHEN 'Low Stock' THEN 2 WHEN 'On Order' THEN 3 ELSE 4 END, inv.sku ASC
  `).all();

  const purchaseOrders = isCustomer
    ? db.prepare(`
        SELECT po.*, sup.name as supplier_name, p.code as project_code
        FROM purchase_orders po
        LEFT JOIN suppliers sup ON sup.id = po.supplier_id
        LEFT JOIN projects p ON p.id = po.project_id
        WHERE po.customer_org = ?
        ORDER BY po.eta_date ASC
      `).all(org)
    : db.prepare(`
        SELECT po.*, sup.name as supplier_name, p.code as project_code
        FROM purchase_orders po
        LEFT JOIN suppliers sup ON sup.id = po.supplier_id
        LEFT JOIN projects p ON p.id = po.project_id
        ORDER BY po.eta_date ASC
      `).all();

  const totalInventoryValue = inventory.reduce((sum, i) => sum + i.on_hand_qty * i.unit_cost_usd, 0);
  const avgOtd = suppliers.length
    ? Number((suppliers.reduce((sum, s) => sum + s.on_time_delivery_pct, 0) / suppliers.length).toFixed(1))
    : 0;

  res.json({
    summary: {
      total_inventory_value: Math.round(totalInventoryValue),
      critical_items: inventory.filter((i) => i.status === 'Critical').length,
      low_stock_items: inventory.filter((i) => i.status === 'Low Stock').length,
      avg_supplier_otd: avgOtd,
      open_pos: purchaseOrders.filter((p) => p.status !== 'Received').length,
      delayed_pos: purchaseOrders.filter((p) => p.status === 'Delayed').length,
    },
    inventory: isCustomer ? inventory.slice(0, 6) : inventory,
    suppliers,
    purchase_orders: purchaseOrders,
  });
});

router.post('/inventory', requireAuth, requireInternal, (req, res) => {
  const b = req.body || {};
  if (!b.sku || !b.name) return res.status(400).json({ error: 'SKU and item name are required.' });
  const qty = Number(b.on_hand_qty) || 0;
  const rop = Number(b.reorder_point) || 0;
  const safety = Number(b.safety_stock) || 0;
  const autoStatus = b.status || (qty <= safety ? 'Critical' : qty <= rop ? 'Low Stock' : 'In Stock');
  try {
    const result = db.prepare(`
      INSERT INTO inventory_items (sku, name, category, site_id, supplier_id, on_hand_qty, allocated_qty, reorder_point, safety_stock, unit_cost_usd, unit, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      b.sku.trim().toUpperCase(), b.name.trim(), b.category || 'Components',
      b.site_id ? Number(b.site_id) : null, b.supplier_id ? Number(b.supplier_id) : null,
      qty, Number(b.allocated_qty) || 0, rop, safety, Number(b.unit_cost_usd) || 0, b.unit || 'pcs', autoStatus
    );
    res.status(201).json({ item: db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(result.lastInsertRowid) });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return res.status(409).json({ error: 'SKU already exists.' });
    throw err;
  }
});

router.put('/inventory/:id', requireAuth, requireInternal, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Inventory item not found.' });
  const b = req.body || {};
  const qty = b.on_hand_qty !== undefined ? Number(b.on_hand_qty) : existing.on_hand_qty;
  const rop = b.reorder_point !== undefined ? Number(b.reorder_point) : existing.reorder_point;
  const safety = b.safety_stock !== undefined ? Number(b.safety_stock) : existing.safety_stock;
  const status = b.status ?? (qty <= safety ? 'Critical' : qty <= rop ? 'Low Stock' : 'In Stock');
  db.prepare(`
    UPDATE inventory_items SET on_hand_qty = ?, allocated_qty = ?, reorder_point = ?, safety_stock = ?, unit_cost_usd = ?, status = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    qty,
    b.allocated_qty !== undefined ? Number(b.allocated_qty) : existing.allocated_qty,
    rop, safety,
    b.unit_cost_usd !== undefined ? Number(b.unit_cost_usd) : existing.unit_cost_usd,
    status, id
  );
  res.json({ item: db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(id) });
});

router.post('/purchase-orders', requireAuth, requireInternal, (req, res) => {
  const b = req.body || {};
  if (!b.item_summary || !b.eta_date) return res.status(400).json({ error: 'Item summary and ETA date are required.' });
  const poNumber = b.po_number || `PO-${Math.floor(90500 + Math.random() * 9000)}`;
  const result = db.prepare(`
    INSERT INTO purchase_orders (po_number, supplier_id, project_id, customer_org, item_summary, total_usd, order_date, eta_date, status, carrier, tracking_number)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    poNumber,
    b.supplier_id ? Number(b.supplier_id) : null,
    b.project_id ? Number(b.project_id) : null,
    b.customer_org || 'AeroVolt Robotics',
    b.item_summary.trim(),
    Number(b.total_usd) || 0,
    b.order_date || new Date().toISOString().slice(0, 10),
    b.eta_date,
    b.status || 'Issued',
    b.carrier || 'DHL Express',
    b.tracking_number || `TRK-${Math.floor(10000000 + Math.random() * 89999999)}`
  );
  const created = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(result.lastInsertRowid);
  pushNotification({
    type: 'info',
    category: 'Supply Chain',
    title: `Purchase Order Issued: ${created.po_number}`,
    message: `${created.item_summary} — ETA ${created.eta_date}.`,
    link: '/supply-chain',
  });
  res.status(201).json({ purchase_order: created });
});

router.put('/purchase-orders/:id', requireAuth, requireInternal, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Purchase order not found.' });
  const b = req.body || {};
  db.prepare(`
    UPDATE purchase_orders SET status = ?, eta_date = ?, carrier = ?, tracking_number = ?
    WHERE id = ?
  `).run(
    b.status ?? existing.status,
    b.eta_date ?? existing.eta_date,
    b.carrier ?? existing.carrier,
    b.tracking_number ?? existing.tracking_number,
    id
  );
  res.json({ purchase_order: db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(id) });
});

router.post('/suppliers', requireAuth, requireInternal, (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.category || !b.contact_email) return res.status(400).json({ error: 'Name, category, and email are required.' });
  const code = b.code || `SUP-${Math.floor(200 + Math.random() * 799)}`;
  const result = db.prepare(`
    INSERT INTO suppliers (code, name, category, country, rating, on_time_delivery_pct, quality_ppm, status, contact_email, lead_time_days)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    code, b.name.trim(), b.category, b.country || 'USA',
    Number(b.rating) || 4.2, Number(b.on_time_delivery_pct) || 95, Number(b.quality_ppm) || 180,
    b.status || 'Approved', b.contact_email.trim(), Number(b.lead_time_days) || 14
  );
  res.status(201).json({ supplier: db.prepare('SELECT * FROM suppliers WHERE id = ?').get(result.lastInsertRowid) });
});

module.exports = router;
