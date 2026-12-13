import { Pool, PoolClient, types } from 'pg';
import 'dotenv/config';

types.setTypeParser(1700, (v: string) => parseFloat(v));

const useSsl =
  process.env.DB_SSL === 'true' ||
  (process.env.DB_SSL !== 'false' && (Boolean(process.env.DATABASE_URL) || process.env.NODE_ENV === 'production'));

const pool = new Pool({
  ...(process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
      }),
  ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  max: 10,                       
  connectionTimeoutMillis: 5000, 
  idleTimeoutMillis: 30000,
  statement_timeout: 15000,       
});

pool.on('error', (err) => console.error('Error pada koneksi database (idle):', err.message));

export async function ensureCompatibilitySchema(): Promise<void> {
  await pool.query(`
    ALTER TABLE super_admin ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMP(0);
    ALTER TABLE admin ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMP(0);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMP(0);
    ALTER TABLE admin ADD COLUMN IF NOT EXISTS branch_id UUID;
    ALTER TABLE admin ADD COLUMN IF NOT EXISTS is_owner BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE login_attempts ADD COLUMN IF NOT EXISTS ip_address TEXT;

    ALTER TABLE products ADD COLUMN IF NOT EXISTS kategori VARCHAR(100) NOT NULL DEFAULT 'Umum';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS specs VARCHAR(255) NOT NULL DEFAULT '';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS satuan VARCHAR(30) NOT NULL DEFAULT 'Pcs';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT '';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE products ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP(0);
    ALTER TABLE products ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP(0) NOT NULL DEFAULT now_wib();

    ALTER TABLE product_orders ADD COLUMN IF NOT EXISTS order_code VARCHAR(30);
    ALTER TABLE product_orders ADD COLUMN IF NOT EXISTS product_id UUID;
    ALTER TABLE product_orders ADD COLUMN IF NOT EXISTS customer_name VARCHAR(100);
    ALTER TABLE product_orders ADD COLUMN IF NOT EXISTS customer_phone VARCHAR(20);
    ALTER TABLE product_orders ADD COLUMN IF NOT EXISTS nama_barang VARCHAR(100);
    ALTER TABLE product_orders ADD COLUMN IF NOT EXISTS kategori VARCHAR(100);
    ALTER TABLE product_orders ADD COLUMN IF NOT EXISTS qty INT NOT NULL DEFAULT 1;
    ALTER TABLE product_orders ADD COLUMN IF NOT EXISTS harga_satuan NUMERIC(12,0) NOT NULL DEFAULT 0;
    ALTER TABLE product_orders ADD COLUMN IF NOT EXISTS confirmed_by_id UUID;
    ALTER TABLE product_orders ADD COLUMN IF NOT EXISTS confirmed_by_name VARCHAR(100);
    ALTER TABLE product_orders ADD COLUMN IF NOT EXISTS confirmed_by_role VARCHAR(20);
    ALTER TABLE product_orders ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP(0) NOT NULL DEFAULT now_wib();

    ALTER TABLE bookings ADD COLUMN IF NOT EXISTS branch_id UUID;
    ALTER TABLE bookings ADD COLUMN IF NOT EXISTS barber_id UUID;

    CREATE TABLE IF NOT EXISTS branches (
      branch_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      kode_cabang VARCHAR(20) NOT NULL,
      nama_cabang VARCHAR(100) NOT NULL,
      tipe VARCHAR(20) NOT NULL DEFAULT 'Cabang',
      alamat VARCHAR(255) NOT NULL DEFAULT '',
      kota VARCHAR(100) NOT NULL DEFAULT '',
      no_whatsapp VARCHAR(20) NOT NULL DEFAULT '',
      foto_url TEXT NOT NULL DEFAULT '',
      maps_url TEXT NOT NULL DEFAULT '',
      jam_buka TIME NOT NULL DEFAULT '08:00',
      jam_tutup TIME NOT NULL DEFAULT '20:00',
      jumlah_blok_waktu INT NOT NULL DEFAULT 6,
      hari_operasional VARCHAR(20) NOT NULL DEFAULT '1,2,3,4,5,6',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP(0) NOT NULL DEFAULT now_wib()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_branches_kode ON branches(kode_cabang);
    CREATE UNIQUE INDEX IF NOT EXISTS uq_branches_nama ON branches(nama_cabang);

    CREATE TABLE IF NOT EXISTS barbers (
      barber_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      branch_id UUID NOT NULL REFERENCES branches(branch_id) ON DELETE CASCADE,
      nama_kapster VARCHAR(100) NOT NULL,
      spesialisasi VARCHAR(255) NOT NULL DEFAULT '',
      no_whatsapp VARCHAR(20) NOT NULL DEFAULT '',
      pengalaman_tahun INT NOT NULL DEFAULT 0,
      bio TEXT NOT NULL DEFAULT '',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP(0) NOT NULL DEFAULT now_wib()
    );

    CREATE TABLE IF NOT EXISTS reviews (
      review_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      booking_id UUID,
      order_id UUID,
      product_id UUID,
      customer_id UUID,
      branch_id UUID,
      barber_id UUID,
      treatment_id UUID,
      rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
      tags VARCHAR(255) NOT NULL DEFAULT '',
      komentar TEXT NOT NULL DEFAULT '',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP(0) NOT NULL DEFAULT now_wib()
    );

    INSERT INTO branches (
      kode_cabang, nama_cabang, tipe, alamat, kota, no_whatsapp,
      jam_buka, jam_tutup, jumlah_blok_waktu, hari_operasional, is_active
    )
    SELECT 'PUSAT', 'Studio Cukur Pusat', 'Pusat', '', '', '',
           '08:00', '20:00', 6, '1,2,3,4,5,6', TRUE
    WHERE NOT EXISTS (SELECT 1 FROM branches);

    CREATE OR REPLACE FUNCTION fn_default_branch_id()
    RETURNS UUID LANGUAGE sql STABLE AS $$
      SELECT branch_id FROM branches WHERE is_active = TRUE ORDER BY (tipe = 'Pusat') DESC, created_at ASC LIMIT 1
    $$;

    CREATE OR REPLACE FUNCTION fn_block_minutes(p_branch_id UUID)
    RETURNS INT LANGUAGE sql STABLE AS $$
      SELECT CASE
        WHEN (SELECT jumlah_blok_waktu FROM branches WHERE branch_id = p_branch_id) > 0
        THEN GREATEST(10, (SELECT (EXTRACT(EPOCH FROM (jam_tutup - jam_buka))::int / 60) / jumlah_blok_waktu
                           FROM branches WHERE branch_id = p_branch_id))
        ELSE 45
      END
    $$;

    CREATE OR REPLACE FUNCTION fn_is_bookable_date(p_tanggal DATE, p_branch_id UUID)
    RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
      SELECT NOT EXISTS (SELECT 1 FROM tanggal_tutup t WHERE t.tanggal = p_tanggal)
             AND EXISTS (SELECT 1 FROM branches b WHERE b.branch_id = p_branch_id AND b.is_active)
    $$;

    CREATE OR REPLACE FUNCTION fn_slots(p_tanggal DATE, p_admin BOOLEAN, p_customer UUID, p_branch_id UUID)
    RETURNS TABLE (
      blok INT,
      jam_mulai TIME,
      jam_selesai TIME,
      status VARCHAR,
      is_mine BOOLEAN
    )
    LANGUAGE sql STABLE AS $$
      WITH br AS (
        SELECT b.*, fn_block_minutes(b.branch_id) AS menit
        FROM branches b
        WHERE b.branch_id = p_branch_id
      )
      SELECT g.blok,
             (br.jam_buka + ((g.blok - 1) * br.menit) * INTERVAL '1 minute')::time AS jam_mulai,
             (br.jam_buka + (g.blok * br.menit) * INTERVAL '1 minute')::time AS jam_selesai,
             CASE
               WHEN EXISTS (
                 SELECT 1 FROM bookings bk
                 WHERE bk.tanggal = p_tanggal
                   AND bk.blok_awal = g.blok
                   AND bk.status <> 'Batal'
               ) THEN 'terisi'::varchar
               ELSE 'tersedia'::varchar
             END AS status,
             EXISTS (
               SELECT 1 FROM bookings bk
               WHERE bk.tanggal = p_tanggal
                 AND bk.blok_awal = g.blok
                 AND p_customer IS NOT NULL
                 AND bk.customer_id = p_customer
             ) AS is_mine
      FROM br
      CROSS JOIN generate_series(1, br.jumlah_blok_waktu) AS g(blok)
    $$;

    UPDATE bookings
    SET branch_id = fn_default_branch_id()
    WHERE branch_id IS NULL;

    DROP VIEW IF EXISTS v_live_queue;
    CREATE VIEW v_live_queue AS
    SELECT b.booking_id,
           b.customer_id,
           b.tanggal,
           b.queue_number,
           b.blok_awal,
           b.jumlah_blok,
           b.status,
           b.queue_order,
           t.nama_treatment AS treatment_name,
           split_part(COALESCE(u.full_name, b.nama_walkin, ''), ' ', 1) AS nama_depan,
           b.branch_id,
           br.nama_cabang,
           b.barber_id,
           bar.nama_kapster,
           b.jam_booking AS jam_mulai,
           (b.jam_booking + (b.jumlah_blok * INTERVAL '45 minutes'))::time AS jam_selesai
    FROM bookings b
    JOIN treatments t ON t.treatment_id = b.treatment_id
    LEFT JOIN users u ON u.user_id = b.customer_id
    LEFT JOIN branches br ON br.branch_id = b.branch_id
    LEFT JOIN barbers bar ON bar.barber_id = b.barber_id;
  `);
}

export interface Actor {
  id?: string | null; 
  role: string;    
  email: string;
  ip: string;
}

export async function withTx<T>(
  actor: Actor,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `SELECT set_config('app.user_id', $1, true),
              set_config('app.user_role', $2, true),
              set_config('app.user_email', $3, true),
              set_config('app.ip_address', $4, true)`,
      [actor.id ?? '', actor.role, actor.email, actor.ip]
    );
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export default pool;