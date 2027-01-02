import { Pool, QueryResultRow } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __pgPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __dbInitialized: Promise<void> | undefined;
}

function getPool(): Pool {
  if (!global.__pgPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is not configured");
    }
    global.__pgPool = new Pool({
      connectionString,
      ssl: { rejectUnauthorized: false },
      max: 10,
      idleTimeoutMillis: 30000,
    });
  }
  return global.__pgPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<T[]> {
  const pool = getPool();
  const res = await pool.query<T>(text, params);
  return res.rows;
}

export async function queryOne<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

export async function getPoolInstance(): Promise<Pool> {
  return getPool();
}

export async function ensureDatabase(): Promise<void> {
  if (!global.__dbInitialized) {
    global.__dbInitialized = initSchemaAndSeed();
  }
  return global.__dbInitialized;
}

async function initSchemaAndSeed(): Promise<void> {
  const pool = getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('owner', 'staff')),
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS shop_settings (
      id INTEGER PRIMARY KEY DEFAULT 1,
      shop_name TEXT NOT NULL DEFAULT 'Motokraft',
      tagline TEXT NOT NULL DEFAULT 'Bike Service Centre & Spare Parts',
      address TEXT NOT NULL DEFAULT 'No. 42, Anna Salai, Velachery, Chennai - 600042',
      phone TEXT NOT NULL DEFAULT '+91 98400 12345',
      gstin TEXT NOT NULL DEFAULT '33AABCM1234F1Z5',
      invoice_footer TEXT NOT NULL DEFAULT 'Thank you for riding with Motokraft! Ride safe.',
      logo_url TEXT NOT NULL DEFAULT '',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE shop_settings ADD COLUMN IF NOT EXISTS logo_url TEXT NOT NULL DEFAULT '';

    CREATE TABLE IF NOT EXISTS mechanics (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      specialty TEXT DEFAULT 'General Service',
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS customers (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      vehicle_no TEXT UNIQUE NOT NULL,
      vehicle_model TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS spare_parts (
      id SERIAL PRIMARY KEY,
      sku TEXT UNIQUE NOT NULL,
      hsn_code TEXT NOT NULL DEFAULT '8714',
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General',
      buy_price NUMERIC(10, 2) NOT NULL DEFAULT 0,
      sell_price NUMERIC(10, 2) NOT NULL DEFAULT 0,
      gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 18,
      stock_qty INTEGER NOT NULL DEFAULT 0,
      low_stock_threshold INTEGER NOT NULL DEFAULT 5,
      is_service BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE spare_parts ADD COLUMN IF NOT EXISTS hsn_code TEXT NOT NULL DEFAULT '8714';

    CREATE TABLE IF NOT EXISTS suppliers (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      gstin TEXT DEFAULT '',
      address TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS stock_purchases (
      id SERIAL PRIMARY KEY,
      part_id INTEGER NOT NULL REFERENCES spare_parts(id) ON DELETE CASCADE,
      supplier_id INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
      supplier_name TEXT DEFAULT '',
      qty INTEGER NOT NULL,
      unit_cost NUMERIC(10, 2) NOT NULL DEFAULT 0,
      total_cost NUMERIC(10, 2) NOT NULL DEFAULT 0,
      paid_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
      balance_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
      payment_status TEXT NOT NULL DEFAULT 'paid' CHECK (payment_status IN ('paid', 'partial', 'credit')),
      notes TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE stock_purchases ADD COLUMN IF NOT EXISTS supplier_id INTEGER REFERENCES suppliers(id) ON DELETE SET NULL;
    ALTER TABLE stock_purchases ADD COLUMN IF NOT EXISTS total_cost NUMERIC(10, 2) NOT NULL DEFAULT 0;
    ALTER TABLE stock_purchases ADD COLUMN IF NOT EXISTS paid_amount NUMERIC(10, 2) NOT NULL DEFAULT 0;
    ALTER TABLE stock_purchases ADD COLUMN IF NOT EXISTS balance_amount NUMERIC(10, 2) NOT NULL DEFAULT 0;
    ALTER TABLE stock_purchases ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'paid';

    CREATE TABLE IF NOT EXISTS supplier_payments (
      id SERIAL PRIMARY KEY,
      supplier_id INTEGER NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
      purchase_id INTEGER REFERENCES stock_purchases(id) ON DELETE SET NULL,
      amount NUMERIC(10, 2) NOT NULL,
      payment_mode TEXT NOT NULL DEFAULT 'cash' CHECK (payment_mode IN ('cash', 'upi', 'bank')),
      notes TEXT DEFAULT '',
      paid_by TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS job_cards (
      id SERIAL PRIMARY KEY,
      job_no TEXT UNIQUE NOT NULL,
      customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      vehicle_no TEXT NOT NULL,
      vehicle_model TEXT DEFAULT '',
      km_reading INTEGER DEFAULT 0,
      fuel_level TEXT DEFAULT 'Half',
      intake_checklist JSONB NOT NULL DEFAULT '{}'::jsonb,
      damage_photos JSONB NOT NULL DEFAULT '[]'::jsonb,
      intake_signature TEXT DEFAULT '',
      delivery_signature TEXT DEFAULT '',
      body_damage TEXT DEFAULT '',
      complaint TEXT NOT NULL,
      approx_quote NUMERIC(10, 2) DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'in_progress', 'ready', 'delivered')),
      assigned_mechanic_id INTEGER REFERENCES mechanics(id) ON DELETE SET NULL,
      next_service_date DATE,
      next_service_km INTEGER DEFAULT 0,
      created_by TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE job_cards ADD COLUMN IF NOT EXISTS fuel_level TEXT DEFAULT 'Half';
    ALTER TABLE job_cards ADD COLUMN IF NOT EXISTS intake_checklist JSONB NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE job_cards ADD COLUMN IF NOT EXISTS damage_photos JSONB NOT NULL DEFAULT '[]'::jsonb;
    ALTER TABLE job_cards ADD COLUMN IF NOT EXISTS intake_signature TEXT DEFAULT '';
    ALTER TABLE job_cards ADD COLUMN IF NOT EXISTS delivery_signature TEXT DEFAULT '';

    CREATE TABLE IF NOT EXISTS appointments (
      id SERIAL PRIMARY KEY,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      vehicle_no TEXT NOT NULL,
      vehicle_model TEXT DEFAULT '',
      appointment_date DATE NOT NULL,
      time_slot TEXT NOT NULL DEFAULT '10:00 AM',
      service_type TEXT NOT NULL DEFAULT 'General Service',
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'checked_in', 'cancelled')),
      job_card_id INTEGER REFERENCES job_cards(id) ON DELETE SET NULL,
      created_by TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS job_card_parts (
      id SERIAL PRIMARY KEY,
      job_card_id INTEGER NOT NULL REFERENCES job_cards(id) ON DELETE CASCADE,
      part_id INTEGER REFERENCES spare_parts(id) ON DELETE SET NULL,
      part_name TEXT NOT NULL,
      qty INTEGER NOT NULL DEFAULT 1,
      unit_price NUMERIC(10, 2) NOT NULL DEFAULT 0,
      gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 18,
      mechanic_id INTEGER REFERENCES mechanics(id) ON DELETE SET NULL,
      mechanic_name TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS bills (
      id SERIAL PRIMARY KEY,
      bill_no TEXT UNIQUE NOT NULL,
      job_card_id INTEGER REFERENCES job_cards(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL DEFAULT 'Walk-in Customer',
      customer_phone TEXT DEFAULT '',
      vehicle_no TEXT DEFAULT '',
      vehicle_model TEXT DEFAULT '',
      is_gst BOOLEAN NOT NULL DEFAULT TRUE,
      subtotal NUMERIC(10, 2) NOT NULL DEFAULT 0,
      gst_total NUMERIC(10, 2) NOT NULL DEFAULT 0,
      discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
      grand_total NUMERIC(10, 2) NOT NULL DEFAULT 0,
      paid_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
      balance_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
      payment_mode TEXT NOT NULL DEFAULT 'cash' CHECK (payment_mode IN ('cash', 'upi', 'card')),
      status TEXT NOT NULL DEFAULT 'paid' CHECK (status IN ('paid', 'partial', 'due', 'held', 'void')),
      void_reason TEXT DEFAULT '',
      voided_by TEXT DEFAULT '',
      voided_at TIMESTAMPTZ,
      whatsapp_sent BOOLEAN NOT NULL DEFAULT FALSE,
      created_by TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE bills ADD COLUMN IF NOT EXISTS paid_amount NUMERIC(10, 2) NOT NULL DEFAULT 0;
    ALTER TABLE bills ADD COLUMN IF NOT EXISTS balance_amount NUMERIC(10, 2) NOT NULL DEFAULT 0;
    ALTER TABLE bills ADD COLUMN IF NOT EXISTS void_reason TEXT DEFAULT '';
    ALTER TABLE bills ADD COLUMN IF NOT EXISTS voided_by TEXT DEFAULT '';
    ALTER TABLE bills ADD COLUMN IF NOT EXISTS voided_at TIMESTAMPTZ;
    ALTER TABLE bills DROP CONSTRAINT IF EXISTS bills_status_check;
    ALTER TABLE bills ADD CONSTRAINT bills_status_check CHECK (status IN ('paid', 'partial', 'due', 'held', 'void'));
    UPDATE bills SET paid_amount = grand_total, balance_amount = 0 WHERE status = 'paid' AND paid_amount = 0 AND grand_total > 0;

    CREATE TABLE IF NOT EXISTS bill_items (
      id SERIAL PRIMARY KEY,
      bill_id INTEGER NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
      part_id INTEGER REFERENCES spare_parts(id) ON DELETE SET NULL,
      hsn_code TEXT DEFAULT '8714',
      item_name TEXT NOT NULL,
      qty INTEGER NOT NULL DEFAULT 1,
      unit_price NUMERIC(10, 2) NOT NULL DEFAULT 0,
      gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 18,
      gst_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
      line_total NUMERIC(10, 2) NOT NULL DEFAULT 0,
      mechanic_id INTEGER REFERENCES mechanics(id) ON DELETE SET NULL,
      mechanic_name TEXT DEFAULT '',
      from_job_card BOOLEAN NOT NULL DEFAULT FALSE
    );

    ALTER TABLE bill_items ADD COLUMN IF NOT EXISTS from_job_card BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE bill_items ADD COLUMN IF NOT EXISTS hsn_code TEXT DEFAULT '8714';

    CREATE TABLE IF NOT EXISTS due_payments (
      id SERIAL PRIMARY KEY,
      bill_id INTEGER NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
      amount NUMERIC(10, 2) NOT NULL,
      payment_mode TEXT NOT NULL DEFAULT 'cash' CHECK (payment_mode IN ('cash', 'upi', 'card')),
      notes TEXT DEFAULT '',
      received_by TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id SERIAL PRIMARY KEY,
      entity_type TEXT NOT NULL,
      entity_id INTEGER,
      action TEXT NOT NULL,
      details TEXT DEFAULT '',
      actor_name TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Petty Cash',
      amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
      created_by TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS day_closings (
      id SERIAL PRIMARY KEY,
      closing_date DATE UNIQUE NOT NULL,
      cash_total NUMERIC(10, 2) NOT NULL DEFAULT 0,
      upi_total NUMERIC(10, 2) NOT NULL DEFAULT 0,
      card_total NUMERIC(10, 2) NOT NULL DEFAULT 0,
      expenses_total NUMERIC(10, 2) NOT NULL DEFAULT 0,
      net_cash NUMERIC(10, 2) NOT NULL DEFAULT 0,
      bills_count INTEGER NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      closed_by TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    UPDATE spare_parts SET hsn_code = '2710' WHERE category = 'Engine Oil' AND hsn_code = '8714';
    UPDATE spare_parts SET hsn_code = '8507' WHERE sku = 'ELC-BATT' AND hsn_code = '8714';
    UPDATE spare_parts SET hsn_code = '9987' WHERE is_service = TRUE AND hsn_code = '8714';
  `);

  const { seedIfEmpty } = await import("./seed");
  await seedIfEmpty(pool);
}
