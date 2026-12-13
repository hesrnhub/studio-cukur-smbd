import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import pool, { withTx } from '../config/db';
import {idParamSchema,listUsersQuerySchema,updateProfileSchema,setStatusSchema,deleteAccountSchema,transactionsQuerySchema} from '../validators/userSchema';

const USER_FIELDS = 'user_id AS id, full_name, email, no_whatsapp, is_active, last_login, created_at';

export const listUsers = async (req: Request, res: Response): Promise<void> => {
  const q = listUsersQuerySchema.safeParse(req.query);
  if (!q.success) {
    res.status(400).json({ message: q.error.issues[0].message });
    return;
  }
  const { page, limit, search, is_active } = q.data;

  const where: string[] = [];
  const params: unknown[] = [];
  if (search) {
    params.push(`%${search.replace(/[\\%_]/g, '\\$&')}%`);
    where.push(`(full_name ILIKE $${params.length} OR email ILIKE $${params.length})`);
  }
  if (is_active !== undefined) {
    params.push(is_active === 'true');
    where.push(`is_active = $${params.length}`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  try {
    const total = Number((await pool.query(`SELECT COUNT(*) FROM users ${whereSql}`, params)).rows[0].count);
    const rows = (
      await pool.query(
        `SELECT ${USER_FIELDS} FROM users ${whereSql}
         ORDER BY created_at DESC, user_id
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, (page - 1) * limit]
      )
    ).rows;

    res.json({
      data: rows,
      pagination: { page, limit, total, total_pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// GET /users/:id  (Customer hanya dirinya sendiri, Admin dan SuperAdmin semua)
export const getUser = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }
  if (req.user!.role === 'User' && req.user!.id !== id.data.id) {
    res.status(403).json({ message: 'Akses ditolak' });
    return;
  }

  try {
    const r = await pool.query(`SELECT ${USER_FIELDS} FROM users WHERE user_id = $1`, [id.data.id]);
    if (r.rows.length === 0) {
      res.status(404).json({ message: 'User tidak ditemukan' });
      return;
    }
    res.json({ data: r.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// PATCH /users/:id/profile  (Customer hanya dirinya sendiri, SuperAdmin semua)
export const updateProfile = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }
  if (req.user!.role === 'User' && req.user!.id !== id.data.id) {
    res.status(403).json({ message: 'Akses ditolak' });
    return;
  }
  const body = updateProfileSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }

  try {
    const actor = { id: req.user!.id, role: req.user!.role, email: req.user!.email, ip: req.ip ?? '0.0.0.0' };
    const updated = await withTx(actor, async (c) => {
      const r = await c.query(
        `UPDATE users
         SET full_name = COALESCE($2, full_name), no_whatsapp = COALESCE($3, no_whatsapp)
         WHERE user_id = $1
         RETURNING ${USER_FIELDS}`,
        [id.data.id, body.data.full_name ?? null, body.data.no_whatsapp ?? null]
      );
      return r.rows[0];
    });

    if (!updated) {
      res.status(404).json({ message: 'User tidak ditemukan' });
      return;
    }
    res.json({ message: 'Profil berhasil diperbarui', data: updated });
  } catch (err: any) {
    if (err?.code === '23505') {
      res.status(409).json({ message: 'Nomor WhatsApp sudah terdaftar' });
      return;
    }
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// PATCH /users/:id/status  (SuperAdmin) - aktifkan atau nonaktifkan akun customer
export const setUserStatus = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  const body = setStatusSchema.safeParse(req.body);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }
  if (!body.success) {
    res.status(400).json({ message: 'is_active harus true atau false' });
    return;
  }
  const { is_active } = body.data;

  try {
    const actor = { id: req.user!.id, role: req.user!.role, email: req.user!.email, ip: req.ip ?? '0.0.0.0' };
    const result = await withTx(actor, async (c) => {
      const r = await c.query(
        'UPDATE users SET is_active = $2 WHERE user_id = $1 RETURNING user_id AS id, full_name, email, is_active',
        [id.data.id, is_active]
      );
      if (r.rows.length === 0) return null;

      // Saat dinonaktifkan, antrean yang belum dilayani ikut dibatalkan
      let cancelled = 0;
      if (!is_active) {
        const q = await c.query(
          `UPDATE bookings SET status = 'Batal', finished_at = now_wib()
           WHERE customer_id = $1 AND status IN ('Menunggu', 'Dipanggil')`,
          [id.data.id]
        );
        cancelled = q.rowCount ?? 0;
      }
      return { user: r.rows[0], cancelled };
    });

    if (!result) {
      res.status(404).json({ message: 'User tidak ditemukan' });
      return;
    }
    res.json({
      message: is_active ? 'Akun customer diaktifkan' : 'Akun customer dinonaktifkan',
      data: { ...result.user, antrean_dibatalkan: result.cancelled },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// DELETE /users/:id  (Customer, hanya akunnya sendiri)
// Akun tidak dihapus dari tabel: riwayat antrean dan transaksi harus tetap utuh. Datanya dianonimkan.
export const deleteAccount = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }
  if (req.user!.id !== id.data.id) {
    res.status(403).json({ message: 'Akses ditolak' });
    return;
  }
  const body = deleteAccountSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }

  try {
    // Konfirmasi password dulu
    const u = await pool.query('SELECT password_hash FROM users WHERE user_id = $1 AND is_active', [id.data.id]);
    if (u.rows.length === 0) {
      res.status(404).json({ message: 'User tidak ditemukan' });
      return;
    }
    if (!(await bcrypt.compare(body.data.password, u.rows[0].password_hash))) {
      res.status(403).json({ message: 'Password salah' });
      return;
    }

    const actor = { id: req.user!.id, role: req.user!.role, email: req.user!.email, ip: req.ip ?? '0.0.0.0' };
    const result = await withTx(actor, async (c) => {
      // Antrean yang sedang dilayani tidak bisa diputus di tengah jalan
      const sedang = await c.query(
        `SELECT 1 FROM bookings WHERE customer_id = $1 AND status = 'Dilayani' LIMIT 1`,
        [id.data.id]
      );
      if (sedang.rows.length > 0) return 'DILAYANI' as const;

      // Batalkan yang belum berjalan
      const q = await c.query(
        `UPDATE bookings SET status = 'Batal', finished_at = now_wib()
         WHERE customer_id = $1 AND status IN ('Menunggu', 'Dipanggil')`,
        [id.data.id]
      );

      // Matikan token reset password yang masih berlaku
      await c.query(
        'UPDATE password_resets SET used_at = now_wib() WHERE user_id = $1 AND used_at IS NULL',
        [id.data.id]
      );

      // Anonimkan identitas dan nonaktifkan akun. Email dan WhatsApp diganti nilai unik
      // supaya yang lama bisa dipakai mendaftar lagi (kolomnya UNIQUE).
      await c.query(
        `UPDATE users
         SET full_name = 'Akun Dihapus',
             email = 'hapus-' || user_id::text || '@dihapus.invalid',
             no_whatsapp = 'x' || substr(replace(user_id::text, '-', ''), 1, 14),
             password_hash = '!',
             is_active = FALSE
         WHERE user_id = $1`,
        [id.data.id]
      );
      return { antrean: q.rowCount ?? 0 };
    });

    if (result === 'DILAYANI') {
      res.status(409).json({ message: 'Antreanmu sedang dilayani, akun bisa dihapus setelah selesai' });
      return;
    }
    res.json({
      message: 'Akun berhasil dihapus',
      antrean_dibatalkan: result.antrean,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// Riwayat layanan (bookings) dan pembelian produk (product_orders) milik satu customer.
const ALL_TX_CTE = `
  WITH all_tx AS (
    SELECT 'layanan'::text AS jenis,
           b.booking_id AS id,
           to_char((b.tanggal + b.jam_booking), 'YYYY-MM-DD HH24:MI') AS waktu,
           (b.tanggal + b.jam_booking)::timestamp AS sort_ts,
           b.status::text AS status,
           b.harga::int AS nominal,
           ('Q-' || lpad(b.queue_number::text, 3, '0'))::text AS nomor,
           tr.nama_treatment::text AS treatment,
           tr.durasi::int AS durasi,
           b.branch_id,
           br.nama_cabang::text AS nama_cabang,
           b.barber_id,
           bar.nama_kapster::text AS nama_kapster,
           rv.review_id,
           rv.rating::int AS review_rating,
           rv.komentar::text AS review_komentar,
           to_char(fn_block_start(b.blok_awal, b.branch_id), 'HH24:MI') AS jam_mulai,
           to_char(fn_block_end(b.blok_awal + b.jumlah_blok - 1, b.branch_id), 'HH24:MI') AS jam_selesai,
           NULL::text AS kategori,
           NULL::int AS qty,
           NULL::int AS harga_satuan,
           NULL::text AS satuan,
           NULL::text AS deskripsi_barang,
           NULL::text AS confirmed_by_name,
           NULL::text AS confirmed_by_role,
           NULL::text AS confirmed_at
    FROM bookings b
    JOIN treatments tr ON tr.treatment_id = b.treatment_id
    LEFT JOIN branches br ON br.branch_id = b.branch_id
    LEFT JOIN barbers bar ON bar.barber_id = b.barber_id
    LEFT JOIN reviews rv ON rv.booking_id = b.booking_id
    WHERE b.customer_id = $1

    UNION ALL

    SELECT 'produk'::text AS jenis,
           po.order_id AS id,
           to_char(po.created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI') AS waktu,
           (po.created_at AT TIME ZONE 'Asia/Jakarta')::timestamp AS sort_ts,
           po.status::text AS status,
           po.total_harga::int AS nominal,
           po.order_code::text AS nomor,
           po.nama_barang::text AS treatment,
           NULL::int AS durasi,
           NULL::uuid AS branch_id,
           NULL::text AS nama_cabang,
           NULL::uuid AS barber_id,
           NULL::text AS nama_kapster,
           rv.review_id,
           rv.rating::int AS review_rating,
           rv.komentar::text AS review_komentar,
           ''::text AS jam_mulai,
           ''::text AS jam_selesai,
           po.kategori::text AS kategori,
           po.qty::int AS qty,
           po.harga_satuan::int AS harga_satuan,
           COALESCE(pr.satuan, 'Pcs')::text AS satuan,
           COALESCE(pr.deskripsi_barang, '')::text AS deskripsi_barang,
           COALESCE(po.confirmed_by_name, '')::text AS confirmed_by_name,
           COALESCE(po.confirmed_by_role, '')::text AS confirmed_by_role,
           to_char(po.confirmed_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI') AS confirmed_at
    FROM product_orders po
    LEFT JOIN products pr ON pr.product_id = po.product_id
    LEFT JOIN reviews rv ON rv.order_id = po.order_id
    WHERE po.user_id = $1
  )`;

const TRANSACTIONS_SQL = `
  ${ALL_TX_CTE}
  SELECT jenis, id, waktu, status, nominal, nomor, treatment, durasi,
         branch_id, nama_cabang, barber_id, nama_kapster,
         review_id, review_rating, review_komentar,
         jam_mulai, jam_selesai, kategori, qty, harga_satuan,
         satuan, deskripsi_barang, confirmed_by_name, confirmed_by_role, confirmed_at
  FROM all_tx
  WHERE ($2::text = 'semua' OR jenis = $2::text)
    AND ($3::text IS NULL OR lower(status) = lower($3::text))
  ORDER BY sort_ts DESC, id
  LIMIT $4 OFFSET $5`;

const TRANSACTIONS_COUNT_SQL = `
  ${ALL_TX_CTE}
  SELECT COUNT(*) FROM all_tx
  WHERE ($2::text = 'semua' OR jenis = $2::text)
    AND ($3::text IS NULL OR lower(status) = lower($3::text))`;

const TRANSACTIONS_SUMMARY_SQL = `
  ${ALL_TX_CTE}
  SELECT COUNT(*) FILTER (WHERE lower(status) = 'selesai') AS total_kunjungan,
         COUNT(*) FILTER (WHERE jenis = 'layanan' AND lower(status) = 'selesai') AS total_layanan,
         COUNT(*) FILTER (WHERE jenis = 'produk' AND lower(status) <> 'dibatalkan') AS total_produk,
         COALESCE(SUM(nominal) FILTER (WHERE lower(status) = 'selesai'), 0) AS total_pembayaran,
         MAX(substr(waktu, 1, 10)) FILTER (WHERE lower(status) = 'selesai') AS kunjungan_terakhir
  FROM all_tx
  WHERE ($2::text = 'semua' OR jenis = $2::text)`;

// GET /users/:id/transactions  (Customer, hanya dirinya sendiri) - riwayat layanan & produk
export const getTransactions = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }
  if (req.user!.id !== id.data.id) {
    res.status(403).json({ message: 'Akses ditolak' });
    return;
  }
  const q = transactionsQuerySchema.safeParse(req.query);
  if (!q.success) {
    res.status(400).json({ message: q.error.issues[0].message });
    return;
  }
  const { page, limit, jenis, status } = q.data;

  try {
    const filter = [id.data.id, jenis, status ?? null];
    const total = Number((await pool.query(TRANSACTIONS_COUNT_SQL, filter)).rows[0].count);
    const rows = (await pool.query(TRANSACTIONS_SQL, [...filter, limit, (page - 1) * limit])).rows;
    const summaryRow = (await pool.query(TRANSACTIONS_SUMMARY_SQL, [id.data.id, jenis])).rows[0];

    const data = rows.map((r) => ({
      jenis: r.jenis,
      id: r.id,
      waktu: r.waktu,
      status: r.status,
      nominal: r.nominal,
      nomor: r.nomor,
      treatment: r.treatment,
      durasi: r.durasi ?? null,
      branch_id: r.branch_id ?? null,
      nama_cabang: r.nama_cabang ?? null,
      barber_id: r.barber_id ?? null,
      nama_kapster: r.nama_kapster ?? null,
      review_id: r.review_id ?? null,
      review_rating: r.review_rating ?? null,
      review_komentar: r.review_komentar ?? null,
      jam_mulai: r.jam_mulai,
      jam_selesai: r.jam_selesai,
      kategori: r.kategori ?? null,
      qty: r.qty ?? null,
      harga_satuan: r.harga_satuan ?? null,
      satuan: r.satuan ?? null,
      deskripsi_barang: r.deskripsi_barang ?? null,
      confirmed_by_name: r.confirmed_by_name ?? null,
      confirmed_by_role: r.confirmed_by_role ?? null,
      confirmed_at: r.confirmed_at ?? null,
    }));

    res.json({
      data,
      summary: {
        total_kunjungan: Number(summaryRow?.total_kunjungan || 0),
        total_layanan: Number(summaryRow?.total_layanan || 0),
        total_produk: Number(summaryRow?.total_produk || 0),
        total_pembayaran: Number(summaryRow?.total_pembayaran || 0),
        kunjungan_terakhir: summaryRow?.kunjungan_terakhir || null,
      },
      pagination: { page, limit, total, total_pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};