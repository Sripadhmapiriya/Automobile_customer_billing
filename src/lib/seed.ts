import { Pool } from "pg";
import { hashPassword } from "./auth";

export async function seedIfEmpty(pool: Pool): Promise<void> {
  const { rows: userCheck } = await pool.query("SELECT COUNT(*)::int AS cnt FROM users");
  if (userCheck[0]?.cnt > 0) {
    return;
  }

  // 1. Shop settings
  await pool.query(`
    INSERT INTO shop_settings (id, shop_name, tagline, address, phone, gstin, invoice_footer)
    VALUES (
      1,
      'Motokraft',
      'Bike Service Centre & Genuine Spares',
      'No. 42, Velachery Main Road, Chennai - 600042',
      '+91 98400 12345',
      '33AABCM1234F1Z5',
      'Thank you for riding with Motokraft! Next service due in 90 days or 3,000 km.'
    )
    ON CONFLICT (id) DO NOTHING;
  `);

  // 2. Users (Owner + Billing Staff)
  const ownerHash = hashPassword("owner123");
  const staffHash = hashPassword("staff123");
  await pool.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES
     ($1, $2, $3, 'owner'),
     ($4, $5, $6, 'staff')`,
    [
      "Pranav (Owner)",
      "owner@motokraft.in",
      ownerHash,
      "Priya (Billing)",
      "staff@motokraft.in",
      staffHash,
    ]
  );

  // 3. Mechanics (no login required)
  const mechRes = await pool.query(`
    INSERT INTO mechanics (name, phone, specialty) VALUES
    ('Ravi Kumar', '98401 11223', 'Engine & Gearbox'),
    ('Karthik S', '98402 33445', 'General Service & Brakes'),
    ('Murugan R', '98403 55667', 'Electrical & Wiring')
    RETURNING id, name;
  `);
  const m1 = mechRes.rows[0];
  const m2 = mechRes.rows[1];
  const m3 = mechRes.rows[2];

  // 4. Spare Parts & Labour Services (with item-wise GST)
  const partsRes = await pool.query(`
    INSERT INTO spare_parts (sku, name, category, buy_price, sell_price, gst_rate, stock_qty, low_stock_threshold, is_service) VALUES
    ('OIL-10W30', 'Motul 10W30 4T Engine Oil (1L)', 'Engine Oil', 310, 420, 18, 24, 6, false),
    ('OIL-20W40', 'Castrol Power1 20W40 (1L)', 'Engine Oil', 340, 450, 18, 4, 6, false),
    ('BRK-PAD-F', 'Front Disc Brake Pad Set', 'Brakes', 220, 350, 28, 12, 4, false),
    ('BRK-SHOE-R', 'Rear Drum Brake Shoe', 'Brakes', 140, 240, 28, 3, 5, false),
    ('CHN-KIT-01', 'Rolon Chain & Sprocket Kit', 'Chain & Kit', 950, 1350, 28, 6, 3, false),
    ('FLT-AIR-01', 'Foam Air Filter Element', 'Filters', 95, 160, 18, 18, 5, false),
    ('FLT-OIL-01', 'Engine Oil Filter', 'Filters', 55, 110, 18, 22, 6, false),
    ('ELC-PLUG', 'NGK Spark Plug', 'Electrical', 85, 140, 18, 2, 5, false),
    ('ELC-BATT', 'Amaron 12V 4Ah Bike Battery', 'Electrical', 980, 1350, 28, 5, 2, false),
    ('ELC-BULB', 'Philips HS1 Headlight Bulb', 'Electrical', 110, 180, 18, 14, 4, false),
    ('CLU-CABLE', 'Clutch Cable Assembly', 'Brakes', 90, 165, 18, 11, 4, false),
    ('TYR-TUBE', 'MRF Rear Tube 3.00-17', 'Tyres & Tubes', 240, 360, 28, 7, 3, false),
    ('SRV-GEN', 'General Bike Service Labour', 'Labour', 0, 450, 18, 999, 0, true),
    ('SRV-WASH', 'Foam Wash & Polish', 'Labour', 0, 150, 18, 999, 0, true),
    ('SRV-ENG', 'Engine Tuning & Carburetor Clean', 'Labour', 0, 350, 18, 999, 0, true),
    ('SRV-ELC', 'Wiring & Electrical Checkup', 'Labour', 0, 250, 18, 999, 0, true)
    RETURNING id, name, sell_price, gst_rate;
  `);
  const parts = partsRes.rows;

  // 5. Customers
  const custRes = await pool.query(`
    INSERT INTO customers (name, phone, vehicle_no, vehicle_model) VALUES
    ('Arjun Mehta', '98410 22334', 'TN09CD4521', 'Royal Enfield Classic 350'),
    ('Suresh Babu', '98411 44556', 'TN07AB8812', 'Honda Activa 6G'),
    ('Deepak Raj', '98412 66778', 'TN10EF1190', 'Yamaha FZ-S V3'),
    ('Vignesh K', '98413 88990', 'TN01GH3304', 'Bajaj Pulsar NS200')
    RETURNING id, name, phone, vehicle_no, vehicle_model;
  `);
  const c1 = custRes.rows[0];
  const c2 = custRes.rows[1];
  const c3 = custRes.rows[2];
  const c4 = custRes.rows[3];

  // 6. Job Cards across all statuses
  const jcRes = await pool.query(
    `INSERT INTO job_cards (job_no, customer_id, customer_name, customer_phone, vehicle_no, vehicle_model, km_reading, body_damage, complaint, approx_quote, status, assigned_mechanic_id, next_service_date, next_service_km, created_by) VALUES
     ('MK-JC-1001', $1, $2, $3, $4, $5, 18450, 'Minor scratch on right tank', 'Periodic service, oil change & front brake squeaking', 1450, 'ready', $6, CURRENT_DATE + INTERVAL '85 days', 21450, 'Priya (Billing)'),
     ('MK-JC-1002', $7, $8, $9, $10, $11, 12300, 'No visible damage', 'Starting trouble in morning, battery check', 1800, 'in_progress', $12, CURRENT_DATE + INTERVAL '90 days', 15300, 'Priya (Billing)'),
     ('MK-JC-1003', $13, $14, $15, $16, $17, 24100, 'Rear mudguard scuff', 'Chain noise & clutch hard', 2100, 'waiting', $18, CURRENT_DATE + INTERVAL '90 days', 27100, 'Priya (Billing)'),
     ('MK-JC-1004', $19, $20, $21, $22, $23, 31200, 'Clean condition', 'General service & foam wash', 1200, 'delivered', $6, CURRENT_DATE + INTERVAL '2 days', 34200, 'Priya (Billing)')
     RETURNING id, job_no;`,
    [
      c1.id, c1.name, c1.phone, c1.vehicle_no, c1.vehicle_model, m1.id,
      c2.id, c2.name, c2.phone, c2.vehicle_no, c2.vehicle_model, m3.id,
      c3.id, c3.name, c3.phone, c3.vehicle_no, c3.vehicle_model, m2.id,
      c4.id, c4.name, c4.phone, c4.vehicle_no, c4.vehicle_model,
    ]
  );

  const jc1 = jcRes.rows[0].id;
  const jc2 = jcRes.rows[1].id;
  const jc4 = jcRes.rows[3].id;

  // 7. Job Card Parts (Mechanic-wise spare parts issued)
  await pool.query(
    `INSERT INTO job_card_parts (job_card_id, part_id, part_name, qty, unit_price, gst_rate, mechanic_id, mechanic_name, notes) VALUES
     ($1, $2, $3, 1, $4, $5, $6, $7, 'Oil change'),
     ($1, $8, $9, 1, $10, $11, $6, $7, 'Front pad replaced'),
     ($1, $12, $13, 1, $14, $15, $6, $7, 'Periodic service labour'),
     ($16, $17, $18, 1, $19, $20, $21, $22, 'Dead battery replaced'),
     ($23, $2, $3, 1, $4, $5, $6, $7, 'Engine oil')`,
    [
      jc1, parts[0].id, parts[0].name, parts[0].sell_price, parts[0].gst_rate, m1.id, m1.name,
      parts[2].id, parts[2].name, parts[2].sell_price, parts[2].gst_rate,
      parts[12].id, parts[12].name, parts[12].sell_price, parts[12].gst_rate,
      jc2, parts[8].id, parts[8].name, parts[8].sell_price, parts[8].gst_rate, m3.id, m3.name,
      jc4,
    ]
  );

  // 8. Sample Bills across the last 7 days so the dashboard chart & Top Used Parts are accurate
  const sampleBills = [
    { no: "MK-2027-0001", daysAgo: 5, name: "Vignesh K", phone: "9841388990", veh: "TN01GH3304", model: "Bajaj Pulsar NS200", mode: "upi", sub: 870, gst: 156.6, disc: 0, total: 1026.6, jc: jc4, partIdx: 12 },
    { no: "MK-2027-0002", daysAgo: 4, name: "Karthikeyan M", phone: "9840911220", veh: "TN22XY9012", model: "TVS Apache RTR 160", mode: "cash", sub: 1350, gst: 378, disc: 50, total: 1678, jc: null, partIdx: 4 },
    { no: "MK-2027-0003", daysAgo: 2, name: "Manoj Kumar", phone: "9840577881", veh: "TN09KL5567", model: "Suzuki Access 125", mode: "card", sub: 350, gst: 98, disc: 0, total: 448, jc: null, partIdx: 2 },
    { no: "MK-2027-0004", daysAgo: 1, name: "Prakash S", phone: "9840733441", veh: "TN07MN2234", model: "Honda Shine", mode: "upi", sub: 450, gst: 81, disc: 0, total: 531, jc: null, partIdx: 12 },
    { no: "MK-2027-0005", daysAgo: 0, name: "Walk-in Customer", phone: "9840099887", veh: "TN09ZZ1001", model: "Hero Splendor+", mode: "cash", sub: 420, gst: 75.6, disc: 0, total: 495.6, jc: null, partIdx: 0 },
  ];

  for (const b of sampleBills) {
    const p = parts[b.partIdx] || parts[0];
    const billRes = await pool.query(
      `INSERT INTO bills (bill_no, job_card_id, customer_name, customer_phone, vehicle_no, vehicle_model, is_gst, subtotal, gst_total, discount_amount, grand_total, paid_amount, balance_amount, payment_mode, status, created_by, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, true, $7, $8, $9, $10, $10, 0, $11, 'paid', 'Priya (Billing)', NOW() - ($12 || ' days')::interval)
       RETURNING id;`,
      [b.no, b.jc, b.name, b.phone, b.veh, b.model, b.sub, b.gst, b.disc, b.total, b.mode, b.daysAgo]
    );
    await pool.query(
      `INSERT INTO bill_items (bill_id, part_id, item_name, qty, unit_price, gst_rate, gst_amount, line_total, mechanic_id, mechanic_name)
       VALUES ($1, $2, $3, 1, $4, $5, $6, $7, $8, $9)`,
      [billRes.rows[0].id, p.id, p.name, b.sub, p.gst_rate, b.gst, b.total, m1.id, m1.name]
    );
  }

  // 9. Sample Petty Cash Expenses
  await pool.query(`
    INSERT INTO expenses (title, category, amount, notes, expense_date, created_by) VALUES
    ('Tea & Snacks for Mechanics', 'Petty Cash', 180, 'Morning & evening tea', CURRENT_DATE, 'Priya (Billing)'),
    ('Cleaning Cloth & Degreaser', 'Shop Supplies', 320, 'Purchased from local hardware', CURRENT_DATE, 'Pranav (Owner)')
  `);
}
