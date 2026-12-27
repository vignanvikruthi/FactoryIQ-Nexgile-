const bcrypt = require('bcryptjs');
const fs = require('node:fs');
const path = require('node:path');
const { db, UPLOADS_DIR } = require('./db');

function initialsOf(name) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

function seedDatabase({ force = false } = {}) {
  const existing = db.prepare('SELECT COUNT(*) as c FROM users').get();
  if (existing.c > 0 && !force) {
    return false;
  }

  const hash = bcrypt.hashSync('FactoryIQ!2026', 10);

  db.exec('BEGIN TRANSACTION;');
  try {
    if (force) {
      for (const table of [
        'document_comments', 'documents', 'notifications', 'service_tickets',
        'purchase_orders', 'inventory_items', 'suppliers', 'ncrs',
        'quality_inspections', 'production_metrics', 'work_orders',
        'production_lines', 'milestones', 'project_members', 'projects',
        'sites', 'users', 'settings',
      ]) {
        db.exec(`DELETE FROM ${table};`);
      }
    }

    // 1. Sites
    const insertSite = db.prepare(`
      INSERT INTO sites (code, name, city, country, type, capacity_utilization, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const sitesData = [
      ['PLT-AUS', 'Austin Smart Gigafactory', 'Austin, TX', 'USA', 'Final Assembly & SMT', 86.4, 'Operational'],
      ['PLT-MUC', 'Munich Precision Center', 'Munich', 'Germany', 'R&D / NPI & CNC', 78.2, 'Operational'],
      ['PLT-PEN', 'Penang Electronics Hub', 'Penang', 'Malaysia', 'High-Volume PCBA', 91.5, 'Operational'],
      ['PLT-BLR', 'Bengaluru Mechatronics Plant', 'Bengaluru', 'India', 'Sub-Assembly & Test', 82.0, 'Operational'],
      ['PLT-GDL', 'Guadalajara Repair Depot', 'Guadalajara', 'Mexico', 'After-Sales & RMA', 67.5, 'Operational'],
    ];
    const siteIds = sitesData.map((s) => Number(insertSite.run(...s).lastInsertRowid));

    // 2. Users covering ALL 12 Roles + Administrator across 4 Access Levels
    const insertUser = db.prepare(`
      INSERT INTO users (name, email, password_hash, role, access_level, department, organization, avatar_initials, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Active')
    `);
    const usersData = [
      // Admin
      ['Karthik Are', 'karthikkittu42@gmail.com', hash, 'Customer Success/Account Team', 'Administrator', 'Executive Operations', 'NEXGILE'],
      // Internal Company Roles (6)
      ['Marcus Vance', 'account@nexgile.com', hash, 'Customer Success/Account Team', 'Manager', 'Customer Success', 'NEXGILE'],
      ['Priya Nair', 'planning@nexgile.com', hash, 'Production Planning', 'Manager', 'Production Planning', 'NEXGILE'],
      ['David Chen', 'ops@nexgile.com', hash, 'Manufacturing Operations', 'Employee', 'Manufacturing Operations', 'NEXGILE'],
      ['Sofia Alvarez', 'quality@nexgile.com', hash, 'Quality Engineering', 'Manager', 'Quality Engineering', 'NEXGILE'],
      ['Henrik Lindqvist', 'logistics@nexgile.com', hash, 'Logistics/Supply Chain', 'Employee', 'Logistics & Supply Chain', 'NEXGILE'],
      ['Kenji Takahashi', 'service@nexgile.com', hash, 'Service and Repair', 'Employee', 'Service & Repair', 'NEXGILE'],
      // External Customer Roles (6) — across two customer organizations for isolation testing
      ['Claire Beaumont', 'c.eng@aerovolt.com', hash, 'Customer Engineering', 'Customer', 'Engineering', 'AeroVolt Robotics'],
      ['Omar Hassan', 'c.supply@aerovolt.com', hash, 'Customer Supply Chain', 'Customer', 'Supply Chain', 'AeroVolt Robotics'],
      ['Rachel Kim', 'c.procure@aerovolt.com', hash, 'Customer Procurement', 'Customer', 'Procurement', 'AeroVolt Robotics'],
      ['Thomas Muller', 'c.quality@medisyn.com', hash, 'Customer Quality and Compliance', 'Customer', 'Quality & Compliance', 'MediSyn Diagnostics'],
      ['Ananya Patel', 'c.pm@medisyn.com', hash, 'Customer Program/Project Management', 'Customer', 'Program Management', 'MediSyn Diagnostics'],
      ['Lucas Moreau', 'c.service@aerovolt.com', hash, 'Customer After-Sales/Service Chain', 'Customer', 'After-Sales Service', 'AeroVolt Robotics'],
    ];
    const userIds = usersData.map((u) => Number(insertUser.run(...u, initialsOf(u[0])).lastInsertRowid));

    // 3. Projects (Programs across R&D, NPI, Pilot, Production, Sustaining)
    const insertProject = db.prepare(`
      INSERT INTO projects (code, name, program, customer_org, phase, health, status, owner_id, site_id, start_date, target_end_date, progress_pct, budget_usd, spent_usd, description, tags)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const projectsData = [
      ['PRJ-2601', 'AV-X9 LiDAR Sensor Module', 'AeroVolt Gen-4 Autonomy', 'AeroVolt Robotics', 'NPI', 'Green', 'Active', userIds[1], siteIds[1], '2026-08-01', '2027-03-15', 68, 1250000, 812000, 'Next-gen solid-state LiDAR assembly with sealed IP67 optics housing and automated calibration line.', 'LiDAR,NPI,IP67,Automotive'],
      ['PRJ-2602', 'AV-48V Power Distribution Unit', 'AeroVolt Gen-4 Autonomy', 'AeroVolt Robotics', 'Production', 'Yellow', 'At Risk', userIds[2], siteIds[0], '2026-03-10', '2027-01-30', 84, 2400000, 2190000, 'High-current 48V smart PDU for autonomous mobile robot fleet. Experiencing silicon carbide MOSFET lead-time pressure.', 'Power,SiC,High-Volume'],
      ['PRJ-2603', 'MS-BioCore Cartridge Analyzer', 'MediSyn Point-of-Care', 'MediSyn Diagnostics', 'Pilot', 'Green', 'Active', userIds[4], siteIds[3], '2026-05-15', '2027-02-28', 74, 1850000, 1295000, 'ISO-13485 regulated microfluidic diagnostic reader transitioning from pilot validation to commercial ramp.', 'Medical,ISO-13485,Pilot'],
      ['PRJ-2604', 'AV-TorqueDrive Actuator Rev C', 'AeroVolt Actuation', 'AeroVolt Robotics', 'Sustaining', 'Green', 'Active', userIds[3], siteIds[2], '2025-11-01', '2027-06-30', 92, 980000, 870000, 'Cost-reduced brushless harmonic actuator production sustaining and dual-source bearing qualification.', 'Mechatronics,Sustaining'],
      ['PRJ-2605', 'MS-OptiLens Thermal Camera', 'MediSyn Imaging 2027', 'MediSyn Diagnostics', 'R&D', 'Red', 'At Risk', userIds[1], siteIds[1], '2026-09-20', '2027-09-01', 28, 1600000, 540000, 'Early-stage infrared imaging module; optical coating vendor failed thermal shock qualification requiring redesign.', 'R&D,Optics,Thermal'],
      ['PRJ-2606', 'HV-GridSync Inverter Controller', 'GridNova Storage', 'GridNova Energy', 'NPI', 'Yellow', 'Active', userIds[2], siteIds[0], '2026-07-01', '2027-04-20', 52, 2100000, 1180000, 'Grid-forming inverter control PCB with UL-1741 compliance testing underway at Austin facility.', 'Energy,PCB,UL-1741'],
      ['PRJ-2607', 'AV-FleetHub Edge Gateway', 'AeroVolt Telemetry', 'AeroVolt Robotics', 'Production', 'Green', 'Active', userIds[5], siteIds[2], '2026-01-12', '2026-12-30', 95, 720000, 668000, 'Rugged 5G industrial edge telemetry box supporting OTA diagnostics across warehouse deployments.', 'IoT,5G,Production'],
      ['PRJ-2608', 'MS-CryoValve Assembly', 'MediSyn Cold Chain', 'MediSyn Diagnostics', 'R&D', 'Green', 'Planning', userIds[4], siteIds[3], '2026-12-01', '2027-08-15', 12, 890000, 95000, 'Precision cryogenic valve assembly program entering DFM review and tooling procurement planning.', 'Cryogenics,DFM,Planning'],
    ];
    const projectIds = projectsData.map((p) => Number(insertProject.run(...p).lastInsertRowid));

    // Link explicit project members (so customers see org projects cleanly)
    const insertPM = db.prepare('INSERT OR IGNORE INTO project_members (project_id, user_id) VALUES (?, ?)');
    for (const pid of [projectIds[0], projectIds[1], projectIds[3], projectIds[6]]) {
      insertPM.run(pid, userIds[7]);
      insertPM.run(pid, userIds[8]);
      insertPM.run(pid, userIds[9]);
      insertPM.run(pid, userIds[12]);
    }
    for (const pid of [projectIds[2], projectIds[4], projectIds[7]]) {
      insertPM.run(pid, userIds[10]);
      insertPM.run(pid, userIds[11]);
    }

    // 4. Milestones
    const insertMilestone = db.prepare(`
      INSERT INTO milestones (project_id, title, owner_name, phase, due_date, completed_date, status, health, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const milestonesData = [
      [projectIds[0], 'EVT Prototype Build Sign-off', 'Claire Beaumont', 'R&D', '2026-09-30', '2026-09-28', 'Completed', 'Green', 'All 25 engineering samples passed optical alignment.'],
      [projectIds[0], 'DVT Thermal & Vibration Chamber', 'Sofia Alvarez', 'NPI', '2026-12-18', '2026-12-16', 'Completed', 'Green', 'Zero housing delamination across 500 thermal cycles.'],
      [projectIds[0], 'PPAP Level 3 Submission', 'Sofia Alvarez', 'NPI', '2027-01-25', null, 'In Progress', 'Green', 'Dimensional reports 80% complete.'],
      [projectIds[0], 'PVT Pilot Line Ramp (200 units)', 'Priya Nair', 'Pilot', '2027-02-28', null, 'Pending', 'Green', 'Fixture calibration scheduled week of Feb 8.'],
      [projectIds[1], 'SiC MOSFET Dual-Source Qualification', 'Henrik Lindqvist', 'Production', '2026-12-10', null, 'Delayed', 'Red', 'Second-source samples delayed at customs clearance.'],
      [projectIds[1], 'Q4 Shipment Milestone (4,500 units)', 'Priya Nair', 'Production', '2027-01-15', null, 'In Progress', 'Yellow', '3,780 units built; overtime shift approved.'],
      [projectIds[2], 'IQ/OQ/PQ Validation Protocol', 'Sofia Alvarez', 'Pilot', '2026-12-05', '2026-12-04', 'Completed', 'Green', 'QA signed off with zero major deviations.'],
      [projectIds[2], 'FDA 510(k) Manufacturing File Freeze', 'Thomas Muller', 'Pilot', '2027-01-20', null, 'In Progress', 'Green', 'Traceability matrix uploaded to collaboration vault.'],
      [projectIds[2], 'Commercial Launch Readiness Review', 'Ananya Patel', 'Production', '2027-02-20', null, 'Pending', 'Green', 'Pending final sterility packaging sign-off.'],
      [projectIds[4], 'Lens Coating Thermal Shock Re-test', 'Marcus Vance', 'R&D', '2026-12-15', null, 'Delayed', 'Red', 'Initial batch cracked at -30C; evaluating alternate coating vendor.'],
      [projectIds[4], 'Design Freeze Gate G2', 'Karthik Are', 'R&D', '2027-02-10', null, 'Pending', 'Yellow', 'Schedule contingent on coating vendor selection.'],
      [projectIds[5], 'UL-1741 EMC Pre-Compliance Scan', 'David Chen', 'NPI', '2027-01-10', null, 'In Progress', 'Yellow', 'Minor emissions spike detected at 142 MHz; shield revision in progress.'],
      [projectIds[6], 'Final Production Lot Closeout', 'Henrik Lindqvist', 'Production', '2026-12-28', null, 'In Progress', 'Green', 'Last 250 units in final burn-in test.'],
      [projectIds[3], 'Dual-Source Bearing PPAP Approval', 'Sofia Alvarez', 'Sustaining', '2027-01-30', null, 'In Progress', 'Green', 'Noise test within 0.4 dB tolerance.'],
    ];
    for (const m of milestonesData) insertMilestone.run(...m);

    // 5. Production Lines
    const insertLine = db.prepare(`
      INSERT INTO production_lines (code, name, site_id, product_family, status, oee_pct, availability_pct, performance_pct, quality_pct, target_units_shift, actual_units_shift, current_wo_code, shift)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const linesData = [
      ['LINE-SMT-01', 'High-Speed SMT Line 1', siteIds[0], 'Power Electronics', 'Running', 87.4, 93.2, 95.1, 98.6, 600, 542, 'WO-8841', 'Shift A'],
      ['LINE-ASM-02', 'PDU Final Assembly Cell', siteIds[0], 'Power Distribution', 'Running', 79.8, 86.5, 93.8, 98.4, 320, 268, 'WO-8842', 'Shift A'],
      ['LINE-OPT-01', 'Cleanroom Optics Calibration', siteIds[1], 'LiDAR Modules', 'Running', 84.1, 91.0, 93.4, 98.9, 120, 108, 'WO-8845', 'Shift B'],
      ['LINE-MED-01', 'ISO-13485 Microfluidics Line', siteIds[3], 'Diagnostic Readers', 'Changeover', 72.5, 79.0, 92.6, 99.1, 80, 54, 'WO-8846', 'Shift A'],
      ['LINE-PCBA-03', 'Automated PCBA Line 3', siteIds[2], 'Edge Telemetry', 'Running', 91.2, 95.4, 96.5, 99.1, 850, 798, 'WO-8843', 'Shift C'],
      ['LINE-ACT-02', 'Servo Actuator Winding & Test', siteIds[2], 'Mechatronics', 'Maintenance', 64.0, 69.8, 93.0, 98.6, 240, 130, 'WO-8847', 'Shift B'],
    ];
    const lineIds = linesData.map((l) => Number(insertLine.run(...l).lastInsertRowid));

    // 6. Work Orders
    const insertWO = db.prepare(`
      INSERT INTO work_orders (wo_number, project_id, line_id, part_number, part_name, quantity_planned, quantity_completed, quantity_scrap, priority, status, due_date, assigned_to, customer_org, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const wosData = [
      ['WO-8841', projectIds[1], lineIds[0], 'PDU-48V-MAIN-B', '48V PDU Main Control Board', 1200, 940, 14, 'Urgent', 'In Progress', '2026-12-29', 'David Chen', 'AeroVolt Robotics', 'Expedited batch for Q4 customer allocation.'],
      ['WO-8842', projectIds[1], lineIds[1], 'PDU-48V-ASM', '48V Smart PDU Enclosure', 640, 412, 6, 'High', 'In Progress', '2027-01-05', 'David Chen', 'AeroVolt Robotics', 'Awaiting torque driver check on Station 4.'],
      ['WO-8843', projectIds[6], lineIds[4], 'FGW-5G-IND-04', 'FleetHub 5G Edge Gateway', 1500, 1420, 9, 'Medium', 'In Progress', '2026-12-28', 'Priya Nair', 'AeroVolt Robotics', 'Final burn-in testing active.'],
      ['WO-8844', projectIds[0], lineIds[2], 'LDR-X9-EVT3', 'AV-X9 LiDAR Core Assembly', 120, 120, 2, 'High', 'Completed', '2026-12-19', 'Sofia Alvarez', 'AeroVolt Robotics', 'All units passed optical range verification.'],
      ['WO-8845', projectIds[0], lineIds[2], 'LDR-X9-DVT1', 'AV-X9 Sealed Optics Housing', 180, 96, 3, 'High', 'In Progress', '2027-01-12', 'Sofia Alvarez', 'AeroVolt Robotics', 'Running laser-weld leak tests.'],
      ['WO-8846', projectIds[2], lineIds[3], 'MBC-READ-PLT', 'BioCore Cartridge Analyzer', 150, 72, 1, 'Medium', 'Quality Hold', '2027-01-18', 'Sofia Alvarez', 'MediSyn Diagnostics', 'Hold pending lot traceability label verification.'],
      ['WO-8847', projectIds[3], lineIds[5], 'TRQ-DRV-REVC', 'TorqueDrive Actuator Rev C', 400, 210, 5, 'Low', 'Scheduled', '2027-01-22', 'David Chen', 'AeroVolt Robotics', 'Resumes after scheduled spindle PM.'],
      ['WO-8848', projectIds[5], lineIds[0], 'GRD-INV-CTL2', 'GridSync Inverter Control PCB', 300, 0, 0, 'High', 'Scheduled', '2027-01-28', 'Priya Nair', 'GridNova Energy', 'Kitted and staged for SMT run.'],
    ];
    for (const w of wosData) insertWO.run(...w);

    // 7. Production Metrics (Last 14 days for smooth Recharts charts)
    const insertMetric = db.prepare(`
      INSERT INTO production_metrics (metric_date, site_id, planned_units, actual_units, scrap_units, oee_pct, fpy_pct)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const baseDate = new Date('2026-12-11T00:00:00Z');
    const dailyOffsets = [
      [1850, 1740, 24, 83.2, 97.6],
      [1900, 1810, 20, 85.4, 98.1],
      [1400, 1345, 14, 84.1, 98.3],
      [1400, 1362, 12, 86.0, 98.5],
      [1950, 1820, 29, 82.5, 97.4],
      [2000, 1934, 18, 87.8, 98.7],
      [2000, 1910, 21, 86.9, 98.2],
      [2050, 1995, 16, 88.6, 98.9],
      [2100, 1960, 26, 85.2, 97.9],
      [1500, 1435, 15, 86.4, 98.4],
      [1500, 1468, 11, 88.9, 99.0],
      [2100, 2045, 17, 89.2, 98.8],
      [2150, 2070, 19, 88.1, 98.5],
      [2150, 2092, 15, 89.5, 98.9],
    ];
    dailyOffsets.forEach((vals, idx) => {
      const d = new Date(baseDate.getTime() + idx * 86400000);
      const dateStr = d.toISOString().slice(0, 10);
      insertMetric.run(dateStr, siteIds[idx % 4], ...vals);
    });

    // 8. Quality Inspections
    const insertInsp = db.prepare(`
      INSERT INTO quality_inspections (inspection_code, project_id, wo_number, inspection_type, part_number, lot_number, sample_size, defects_found, result, inspector_name, inspected_at, customer_org, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const inspData = [
      ['INS-5101', projectIds[1], 'WO-8841', 'In-Process', 'PDU-48V-MAIN-B', 'LOT-2612-A', 80, 1, 'Pass', 'Sofia Alvarez', '2026-12-23', 'AeroVolt Robotics', 'Solder paste volume well within IPC-A-610 Class 3 limits.'],
      ['INS-5102', projectIds[2], 'WO-8846', 'Final', 'MBC-READ-PLT', 'LOT-2612-M', 30, 2, 'Conditional', 'Sofia Alvarez', '2026-12-22', 'MediSyn Diagnostics', 'Two barcode labels smudged; relabeling approved post-review.'],
      ['INS-5103', projectIds[0], 'WO-8845', 'Incoming', 'OPT-LENS-67', 'LOT-2612-L', 50, 0, 'Pass', 'Kenji Takahashi', '2026-12-21', 'AeroVolt Robotics', 'Optical clarity and anti-reflective coating passed spec.'],
      ['INS-5104', projectIds[4], '', 'Audit', 'THM-COAT-V2', 'LOT-2612-T', 20, 6, 'Fail', 'Sofia Alvarez', '2026-12-18', 'MediSyn Diagnostics', 'Micro-fractures observed after -30C thermal shock cycle.'],
      ['INS-5105', projectIds[6], 'WO-8843', 'Final', 'FGW-5G-IND-04', 'LOT-2612-F', 100, 1, 'Pass', 'David Chen', '2026-12-24', 'AeroVolt Robotics', 'RF throughput and drop test passed.'],
      ['INS-5106', projectIds[5], 'WO-8848', 'Incoming', 'SIC-MOS-1200', 'LOT-2612-S', 60, 0, 'Pass', 'Henrik Lindqvist', '2026-12-20', 'GridNova Energy', 'CoC and X-ray void inspection verified.'],
    ];
    for (const i of inspData) insertInsp.run(...i);

    // 9. NCRs / CAPAs
    const insertNCR = db.prepare(`
      INSERT INTO ncrs (ncr_number, project_id, title, severity, category, source, status, owner_name, root_cause, corrective_action, due_date, customer_org)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const ncrsData = [
      ['NCR-3041', projectIds[4], 'Thermal coating delamination at -30C', 'Critical', 'Material Defect', 'Supplier', 'Open', 'Sofia Alvarez', 'Thermal expansion mismatch between substrate and AR coating.', 'Qualify dual-source vapor-deposition coating supplier.', '2027-01-08', 'MediSyn Diagnostics'],
      ['NCR-3042', projectIds[1], 'Torque variance on busbar terminal M6', 'Major', 'Assembly Process', 'Internal', 'CAPA Assigned', 'David Chen', 'Clutch drift on pneumatic torque driver #04.', 'Upgrade Station 4 to closed-loop DC electric torque tool.', '2027-01-03', 'AeroVolt Robotics'],
      ['NCR-3043', projectIds[2], 'Smudged UDI serialization label on housing', 'Minor', 'Labeling / Packaging', 'Internal', 'Containment', 'Priya Nair', 'Worn thermal transfer printhead roller.', 'Replace printhead and add inline vision OCR verify.', '2026-12-30', 'MediSyn Diagnostics'],
      ['NCR-3044', projectIds[0], 'IP67 gasket pinch on corner fastener', 'Major', 'Mechanical Fit', 'Internal', 'Under Investigation', 'Sofia Alvarez', 'Fixture alignment pin 0.3mm out of tolerance.', 'Machine updated nest fixture and re-run leak audit.', '2027-01-12', 'AeroVolt Robotics'],
      ['NCR-3045', projectIds[6], 'Transient RSSI dip on antenna batch', 'Minor', 'Component Spec', 'Supplier', 'Closed', 'Kenji Takahashi', 'Sub-optimal solder fillet on RF shield clip.', 'Updated stencil aperture and closed 8D report with customer.', '2026-12-15', 'AeroVolt Robotics'],
      ['NCR-3046', projectIds[5], 'EMC emissions peak at 142 MHz', 'Major', 'Electrical Test', 'Internal', 'Under Investigation', 'Marcus Vance', 'Return path inductance on gate driver layer.', 'Revise PCB ground plane stitch vias for Rev B.', '2027-01-20', 'GridNova Energy'],
    ];
    for (const n of ncrsData) insertNCR.run(...n);

    // 10. Suppliers
    const insertSupplier = db.prepare(`
      INSERT INTO suppliers (code, name, category, country, rating, on_time_delivery_pct, quality_ppm, status, contact_email, lead_time_days)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const suppliersData = [
      ['SUP-101', 'Infineon Power Systems', 'Semiconductors', 'Germany', 4.8, 96.4, 110, 'Approved', 'supply@infineon-partner.example', 28],
      ['SUP-102', 'OptiCore Photonics AG', 'Optical Assemblies', 'Switzerland', 4.1, 88.2, 680, 'Conditional', 'qa@opticore.example', 21],
      ['SUP-103', 'Nippon Precision Bearings', 'Mechanical Components', 'Japan', 4.9, 98.7, 65, 'Approved', 'orders@npb.example', 14],
      ['SUP-104', 'Kestrel CNC Machining', 'Enclosures & Heatsinks', 'USA', 4.6, 94.5, 190, 'Approved', 'sales@kestrelcnc.example', 10],
      ['SUP-105', 'Shenzhen FlexPCB Tech', 'Bare PCBs', 'China', 3.7, 84.0, 920, 'Watchlist', 'dispatch@flexpcb.example', 18],
      ['SUP-106', 'MedGrade Polymers Ltd', 'Medical Plastics', 'Ireland', 4.7, 97.1, 95, 'Approved', 'accounts@medgrade.example', 16],
    ];
    const supplierIds = suppliersData.map((s) => Number(insertSupplier.run(...s).lastInsertRowid));

    // 11. Inventory Items
    const insertInv = db.prepare(`
      INSERT INTO inventory_items (sku, name, category, site_id, supplier_id, on_hand_qty, allocated_qty, reorder_point, safety_stock, unit_cost_usd, unit, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const invData = [
      ['SKU-SIC-1200', '1200V SiC MOSFET TO-247', 'Semiconductors', siteIds[0], supplierIds[0], 420, 380, 600, 300, 14.8, 'pcs', 'Critical'],
      ['SKU-MCU-H750', 'STM32H750 Industrial MCU', 'Semiconductors', siteIds[0], supplierIds[0], 2450, 1100, 800, 400, 9.4, 'pcs', 'In Stock'],
      ['SKU-OPT-LENS', 'Aspheric IP67 LiDAR Lens', 'Optics', siteIds[1], supplierIds[1], 195, 140, 220, 120, 68.0, 'pcs', 'Low Stock'],
      ['SKU-BRG-6004', 'Ceramic Hybrid Bearing 6004', 'Mechanical', siteIds[2], supplierIds[2], 3200, 840, 900, 450, 12.2, 'pcs', 'In Stock'],
      ['SKU-ENC-PDU', 'Die-Cast Aluminum PDU Chassis', 'Enclosures', siteIds[0], supplierIds[3], 680, 420, 300, 150, 34.5, 'pcs', 'In Stock'],
      ['SKU-PCB-GRD', '8-Layer GridSync Control PCB', 'PCBs', siteIds[0], supplierIds[4], 160, 150, 350, 200, 26.75, 'pcs', 'On Order'],
      ['SKU-POL-MBC', 'ISO-13485 Microfluidic Cartridge Blank', 'Medical Plastics', siteIds[3], supplierIds[5], 5400, 1200, 1500, 750, 4.15, 'pcs', 'In Stock'],
      ['SKU-ANT-5G', 'Rugged Dual-Band 5G Antenna', 'RF / Telemetry', siteIds[2], supplierIds[4], 410, 310, 450, 200, 11.9, 'pcs', 'Low Stock'],
    ];
    for (const inv of invData) insertInv.run(...inv);

    // 12. Purchase Orders
    const insertPO = db.prepare(`
      INSERT INTO purchase_orders (po_number, supplier_id, project_id, customer_org, item_summary, total_usd, order_date, eta_date, status, carrier, tracking_number)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const posData = [
      ['PO-90412', supplierIds[0], projectIds[1], 'AeroVolt Robotics', '2,000x 1200V SiC MOSFET TO-247', 29600, '2026-11-28', '2026-12-27', 'Delayed', 'DHL Express', 'DHL-88291044'],
      ['PO-90415', supplierIds[1], projectIds[0], 'AeroVolt Robotics', '400x Aspheric IP67 LiDAR Lenses', 27200, '2026-12-08', '2026-12-29', 'In Transit', 'FedEx Priority', 'FDX-44901283'],
      ['PO-90418', supplierIds[3], projectIds[1], 'AeroVolt Robotics', '1,000x Die-Cast PDU Chassis', 34500, '2026-12-10', '2026-12-22', 'Received', 'UPS Freight', 'UPS-77120031'],
      ['PO-90421', supplierIds[4], projectIds[5], 'GridNova Energy', '600x 8-Layer GridSync PCBs', 16050, '2026-12-05', '2027-01-04', 'Customs', 'Maersk Air', 'MSK-55102938'],
      ['PO-90424', supplierIds[5], projectIds[2], 'MediSyn Diagnostics', '10,000x Microfluidic Cartridge Blanks', 41500, '2026-12-14', '2027-01-02', 'In Transit', 'DHL Medical', 'DHL-99301124'],
      ['PO-90428', supplierIds[2], projectIds[3], 'AeroVolt Robotics', '2,500x Ceramic Hybrid Bearings', 30500, '2026-12-19', '2027-01-06', 'Issued', 'Nippon Express', 'NEX-30119422'],
    ];
    for (const po of posData) insertPO.run(...po);

    // 13. After-Sales Service Tickets (RMAs, Warranty, Repair)
    const insertTicket = db.prepare(`
      INSERT INTO service_tickets (ticket_number, type, project_id, customer_org, product_name, serial_number, priority, status, assigned_to, warranty_status, issue_summary, resolution_notes, turnaround_days)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const ticketsData = [
      ['RMA-7101', 'RMA', projectIds[1], 'AeroVolt Robotics', 'AV-48V Power Distribution Unit', 'AV-PDU-260412', 'High', 'In Repair', 'Kenji Takahashi', 'In Warranty', 'Intermittent over-current trip during regenerative braking.', 'Replacing MOSFET gate resistor bank and running 24h load test.', 4.5],
      ['RMA-7102', 'Warranty', projectIds[6], 'AeroVolt Robotics', 'AV-FleetHub Edge Gateway', 'FGW-260991', 'Medium', 'Resolved', 'Kenji Takahashi', 'In Warranty', 'SIM tray latch failed during field swap.', 'Replaced ruggedized rear cover assembly; shipped back.', 3.0],
      ['RMA-7103', 'Field Repair', projectIds[2], 'MediSyn Diagnostics', 'MS-BioCore Cartridge Analyzer', 'MBC-260018', 'Critical', 'Diagnosing', 'Sofia Alvarez', 'Extended', 'Optical sensor calibration drift above 1.2% threshold.', 'Remote telemetry pulled; dispatch field service kit scheduled.', 2.0],
      ['RMA-7104', 'Technical Support', projectIds[3], 'AeroVolt Robotics', 'AV-TorqueDrive Actuator Rev C', 'TRQ-259822', 'Low', 'Closed', 'David Chen', 'Out of Warranty', 'Customer requested updated CAN-bus firmware tuning parameters.', 'Provided Rev C.4 tuning guide and verified RPM curve.', 1.0],
      ['RMA-7105', 'Warranty', projectIds[1], 'AeroVolt Robotics', 'AV-48V Power Distribution Unit', 'AV-PDU-260518', 'High', 'Awaiting Parts', 'Kenji Takahashi', 'In Warranty', 'Terminal lug discoloration reported during warehouse audit.', 'Holding replacement busbar kit from Austin stock.', 6.2],
      ['RMA-7106', 'RMA', projectIds[2], 'MediSyn Diagnostics', 'MS-BioCore Cartridge Analyzer', 'MBC-260041', 'Medium', 'Open', 'Kenji Takahashi', 'In Warranty', 'Touchscreen unresponsive after firmware rollback.', 'Awaiting return unit arrival at Guadalajara depot.', 0.5],
    ];
    for (const t of ticketsData) insertTicket.run(...t);

    // 14. Documents (create real sample local files in uploads/ so download works immediately!)
    const sampleDocs = [
      ['DOC-401', 'AV-X9 LiDAR Mechanical ICD Rev 2.4', 'CAD / Drawing', projectIds[0], 'AeroVolt Robotics', '2.4', 'Approved', 'Claire Beaumont', 'av-x9-lidar-icd-v2.4.txt', 'Interface control dimensions, mounting torque specs, and IP67 sealing tolerances for AV-X9 LiDAR module.'],
      ['DOC-402', 'PDU 48V PPAP Level 3 Package', 'PPAP / Compliance', projectIds[1], 'AeroVolt Robotics', '1.8', 'In Review', 'Sofia Alvarez', 'pdu-48v-ppap-summary.txt', 'Control plan, PFMEA summary, Gage R&R results, and initial process capability (Cpk 1.48).'],
      ['DOC-403', 'ISO-13485 Validation Protocol IQ/OQ/PQ', 'Quality Report', projectIds[2], 'MediSyn Diagnostics', '3.1', 'Approved', 'Thomas Muller', 'medisyn-iq-oq-pq-protocol.txt', 'Signed validation report for Bengaluru ISO-13485 Microfluidics line pilot build.'],
      ['DOC-404', 'SMT Line 1 Changeover SOP', 'SOP / Work Instruction', projectIds[1], 'AeroVolt Robotics', '2.0', 'Approved', 'David Chen', 'smt-line1-sop.txt', 'Standard operating procedure for stencil wipe, feeder verification, and first-article AOI check.'],
      ['DOC-405', 'OptiLens Thermal Shock Failure Analysis', 'Quality Report', projectIds[4], 'MediSyn Diagnostics', '0.9', 'Draft', 'Sofia Alvarez', 'optilens-failure-analysis.txt', 'Microscopy images and thermal expansion root cause investigation for NCR-3041.'],
      ['DOC-406', 'Q4 Supply Allocation & Escalation Plan', 'Project Plan', projectIds[1], 'AeroVolt Robotics', '1.2', 'Approved', 'Marcus Vance', 'q4-supply-escalation-plan.txt', 'Contingency sourcing schedule for 1200V SiC MOSFETs and expedited air freight approvals.'],
      ['DOC-407', 'FleetHub 5G CE & FCC Compliance Cert', 'PPAP / Compliance', projectIds[6], 'AeroVolt Robotics', '1.0', 'Approved', 'Henrik Lindqvist', 'fleethub-ce-fcc-cert.txt', 'Accredited lab test summary for FCC Part 15B and CE RED compliance.'],
      ['DOC-408', 'GridSync Inverter Control Schematic Rev B', 'Engineering Spec', projectIds[5], 'GridNova Energy', '1.4', 'In Review', 'Priya Nair', 'gridsync-revb-notes.txt', 'PCB grounding revision notes addressing 142 MHz EMC pre-compliance spike.'],
    ];
    const insertDoc = db.prepare(`
      INSERT INTO documents (doc_code, title, category, project_id, customer_org, version, status, uploaded_by, file_name, stored_name, file_size, mime_type, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const docIds = sampleDocs.map((d) => {
      const storedName = `seed-${d[8]}`;
      const body = [
        `NEXGILE - FACTORYIQ DOCUMENT VAULT`,
        `Document Code: ${d[0]}`,
        `Title: ${d[1]}`,
        `Category: ${d[2]}`,
        `Organization: ${d[4]}`,
        `Version: ${d[5]}  |  Status: ${d[6]}`,
        `Uploaded By: ${d[7]}`,
        ``,
        `Summary / Notes:`,
        d[9],
      ].join('\n');
      const fullPath = path.join(UPLOADS_DIR, storedName);
      fs.writeFileSync(fullPath, body, 'utf8');
      const stat = fs.statSync(fullPath);
      return Number(insertDoc.run(d[0], d[1], d[2], d[3], d[4], d[5], d[6], d[7], d[8], storedName, stat.size, 'text/plain', d[9]).lastInsertRowid);
    });

    // Document comments
    const insertComment = db.prepare(`
      INSERT INTO document_comments (document_id, user_id, author_name, author_role, comment)
      VALUES (?, ?, ?, ?, ?)
    `);
    insertComment.run(docIds[1], userIds[7], 'Claire Beaumont', 'Customer Engineering', 'Please confirm Cpk values for thermal pad thickness before final PPAP sign-off.');
    insertComment.run(docIds[1], userIds[4], 'Sofia Alvarez', 'Quality Engineering', 'Updated appendix B uploaded — thermal pad Cpk measured at 1.54 across 125 samples.');
    insertComment.run(docIds[2], userIds[11], 'Ananya Patel', 'Customer Program/Project Management', 'Excellent turnaround. Sharing with regulatory affairs today.');
    insertComment.run(docIds[4], userIds[10], 'Thomas Muller', 'Customer Quality and Compliance', 'Requesting weekly updates on alternate coating vendor qualification.');

    // 15. Notifications
    const insertNotif = db.prepare(`
      INSERT INTO notifications (user_id, type, category, title, message, link, is_read)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const notifsData = [
      [null, 'alert', 'Supply Chain', 'Critical Stock Alert: SKU-SIC-1200', '1200V SiC MOSFET inventory dropped below safety buffer (420 on hand, 380 allocated).', '/supply-chain', 0],
      [null, 'alert', 'Quality', 'Critical NCR Opened: NCR-3041', 'Thermal coating delamination reported on MS-OptiLens Thermal Camera (-30C shock test).', '/quality', 0],
      [null, 'warning', 'Production', 'Work Order WO-8846 on Quality Hold', 'ISO-13485 Microfluidics Line holding 72 units pending UDI label check.', '/production', 0],
      [null, 'warning', 'Supply Chain', 'Shipment Delayed: PO-90412', 'DHL Express shipment from Infineon Power Systems delayed 4 days in transit.', '/supply-chain', 0],
      [null, 'success', 'Projects', 'Milestone Completed: DVT Thermal Chamber', 'AV-X9 LiDAR Sensor Module passed 500 thermal cycles with zero defects.', '/projects', 1],
      [null, 'info', 'After-Sales', 'New RMA Ticket: RMA-7106', 'MediSyn Diagnostics logged an unresponsive touchscreen RMA at Guadalajara depot.', '/after-sales', 0],
      [null, 'info', 'Documents', 'New Comment on PDU 48V PPAP', 'Claire Beaumont requested thermal pad Cpk confirmation.', '/documents', 1],
    ];
    for (const n of notifsData) insertNotif.run(...n);

    // 16. Settings
    const insertSetting = db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?)`);
    const defaultSettings = [
      ['company_name', 'NEXGILE Manufacturing Corp.'],
      ['portal_title', 'FactoryIQ Manufacturing Excellence Portal'],
      ['timezone', 'UTC+05:30 (Asia/Kolkata)'],
      ['default_currency', 'USD'],
      ['oee_target_pct', '85'],
      ['fpy_target_pct', '98.5'],
      ['otd_target_pct', '96'],
      ['low_stock_alert_email', 'supply-alerts@nexgile.com'],
      ['quality_escalation_email', 'quality-alerts@nexgile.com'],
      ['auto_notify_customer_on_ncr', 'true'],
      ['require_approval_for_docs', 'true'],
      ['retention_days', '365'],
    ];
    for (const [k, v] of defaultSettings) insertSetting.run(k, v);

    db.exec('COMMIT;');
    return true;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

if (require.main === module) {
  const force = process.argv.includes('--force');
  const didSeed = seedDatabase({ force });
  console.log(didSeed ? 'Seeded FactoryIQ SQLite database successfully.' : 'Database already contains data (use --force to reset).');
}

module.exports = { seedDatabase };
