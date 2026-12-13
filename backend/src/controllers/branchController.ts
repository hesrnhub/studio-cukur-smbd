import { Request, Response } from 'express';
import pool, { withTx } from '../config/db';
import { createBranchSchema, idParamSchema, updateBranchSchema } from '../validators/branchSchema';

const actorOf = (req: Request) => ({
  id: req.user!.id,
  role: req.user!.role,
  email: req.user!.email,
  ip: req.ip ?? '0.0.0.0',
});

const BRANCH_COLS = `
  b.branch_id AS id,
  b.kode_cabang,
  b.nama_cabang,
  b.tipe,
  b.alamat,
  b.kota,
  b.no_whatsapp,
  b.foto_url,
  b.maps_url,
  to_char(b.jam_buka, 'HH24:MI') AS jam_buka,
  to_char(b.jam_tutup, 'HH24:MI') AS jam_tutup,
  b.jumlah_blok_waktu,
  b.hari_operasional,
  b.is_active,
  b.created_at
`;

// GET /branches (Publik; Owner/Staff bisa ?all=true)
export const listBranches = async (req: Request, res: Response): Promise<void> => {
  const isStaff = req.user?.role === 'Admin' || req.user?.role === 'SuperAdmin';
  const showAll = isStaff && req.query.all === 'true';

  try {
    const where = showAll ? '' : 'WHERE b.is_active = TRUE';
    const r = await pool.query(
      `SELECT ${BRANCH_COLS},
              (SELECT COUNT(*)::int FROM barbers bar WHERE bar.branch_id = b.branch_id AND bar.is_active = TRUE) AS jumlah_kapster,
              (SELECT ROUND(AVG(rv.rating)::numeric, 1)::float FROM reviews rv WHERE rv.branch_id = b.branch_id) AS avg_rating,
              (SELECT COUNT(*)::int FROM reviews rv WHERE rv.branch_id = b.branch_id) AS review_count
       FROM branches b
       ${where}
       ORDER BY (b.tipe = 'Pusat') DESC, b.created_at ASC`
    );
    res.json({ data: r.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// POST /branches (Owner / SuperAdmin)
export const createBranch = async (req: Request, res: Response): Promise<void> => {
  const body = createBranchSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }
  const d = body.data;

  try {
    const created = await withTx(actorOf(req), async (c) => {
      const ins = await c.query(
        `INSERT INTO branches (kode_cabang, nama_cabang, tipe, alamat, kota, no_whatsapp, foto_url, maps_url, jam_buka, jam_tutup, jumlah_blok_waktu, hari_operasional)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::time, $10::time, $11, $12)
         RETURNING branch_id AS id, kode_cabang, nama_cabang, tipe, alamat, kota, no_whatsapp, foto_url, maps_url,
                   to_char(jam_buka, 'HH24:MI') AS jam_buka, to_char(jam_tutup, 'HH24:MI') AS jam_tutup,
                   jumlah_blok_waktu, hari_operasional, is_active, created_at`,
        [d.kode_cabang, d.nama_cabang, d.tipe, d.alamat, d.kota, d.no_whatsapp ?? '', d.foto_url ?? '', d.maps_url ?? '', d.jam_buka, d.jam_tutup, d.jumlah_blok_waktu, d.hari_operasional]
      );
      return ins.rows[0];
    });
    res.status(201).json({ message: 'Cabang berhasil ditambahkan', data: created });
  } catch (err: any) {
    if (err?.code === '23505') {
      res.status(409).json({ message: 'Kode atau nama cabang sudah digunakan' });
      return;
    }
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// PATCH /branches/:id (Owner / SuperAdmin)
export const updateBranch = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }
  const body = updateBranchSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }
  const d = body.data;

  try {
    const out = await withTx(actorOf(req), async (c) => {
      const existing = (await c.query('SELECT to_char(jam_buka, \'HH24:MI\') AS jam_buka, to_char(jam_tutup, \'HH24:MI\') AS jam_tutup FROM branches WHERE branch_id = $1', [id.data.id])).rows[0];
      if (!existing) return { notFound: true as const };

      const nextOpen = d.jam_buka ?? existing.jam_buka;
      const nextClose = d.jam_tutup ?? existing.jam_tutup;
      if (nextClose <= nextOpen) {
        return { badHours: true as const };
      }

      const upd = await c.query(
        `UPDATE branches
         SET nama_cabang = COALESCE($2, nama_cabang),
             tipe = COALESCE($3, tipe),
             alamat = COALESCE($4, alamat),
             kota = COALESCE($5, kota),
             no_whatsapp = COALESCE($6, no_whatsapp),
             foto_url = COALESCE($7, foto_url),
             maps_url = COALESCE($8, maps_url),
             jam_buka = COALESCE($9::time, jam_buka),
             jam_tutup = COALESCE($10::time, jam_tutup),
             jumlah_blok_waktu = COALESCE($11, jumlah_blok_waktu),
             hari_operasional = COALESCE($12, hari_operasional),
             is_active = COALESCE($13, is_active)
         WHERE branch_id = $1
         RETURNING branch_id AS id, kode_cabang, nama_cabang, tipe, alamat, kota, no_whatsapp, foto_url, maps_url,
                   to_char(jam_buka, 'HH24:MI') AS jam_buka, to_char(jam_tutup, 'HH24:MI') AS jam_tutup,
                   jumlah_blok_waktu, hari_operasional, is_active, created_at`,
        [
          id.data.id,
          d.nama_cabang ?? null,
          d.tipe ?? null,
          d.alamat ?? null,
          d.kota ?? null,
          d.no_whatsapp ?? null,
          d.foto_url ?? null,
          d.maps_url ?? null,
          d.jam_buka ?? null,
          d.jam_tutup ?? null,
          d.jumlah_blok_waktu ?? null,
          d.hari_operasional ?? null,
          d.is_active ?? null,
        ]
      );
      return { row: upd.rows[0] };
    });

    if ('notFound' in out) {
      res.status(404).json({ message: 'Cabang tidak ditemukan' });
      return;
    }
    if ('badHours' in out) {
      res.status(400).json({ message: 'Jam tutup harus lebih besar dari jam buka' });
      return;
    }
    res.json({ message: 'Data cabang berhasil diperbarui', data: out.row });
  } catch (err: any) {
    if (err?.code === '23505') {
      res.status(409).json({ message: 'Nama cabang sudah digunakan' });
      return;
    }
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// DELETE /branches/:id (Owner / SuperAdmin)
export const deleteBranch = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }

  try {
    const out = await withTx(actorOf(req), async (c) => {
      const cur = (await c.query('SELECT tipe FROM branches WHERE branch_id = $1', [id.data.id])).rows[0];
      if (!cur) return { error: [404, 'Cabang tidak ditemukan'] as const };
      if (cur.tipe === 'Pusat') return { error: [409, 'Cabang Pusat tidak dapat dihapus'] as const };

      const del = await c.query('DELETE FROM branches WHERE branch_id = $1 RETURNING branch_id AS id, nama_cabang', [id.data.id]);
      return { data: del.rows[0] };
    });

    if ('error' in out && out.error) {
      res.status(out.error[0]).json({ message: out.error[1] });
      return;
    }
    res.json({ message: 'Cabang berhasil dihapus', data: out.data });
  } catch (err: any) {
    if (err?.code === '23503') {
      res.status(409).json({ message: 'Cabang masih memiliki data antrean/staff/kapster, nonaktifkan saja jika tidak dipakai' });
      return;
    }
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

