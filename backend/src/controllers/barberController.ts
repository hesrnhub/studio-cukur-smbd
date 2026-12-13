import { Request, Response } from 'express';
import pool, { withTx } from '../config/db';
import { createBarberSchema, idParamSchema, updateBarberSchema } from '../validators/barberSchema';

const actorOf = (req: Request) => ({
  id: req.user!.id,
  role: req.user!.role,
  email: req.user!.email,
  ip: req.ip ?? '0.0.0.0',
});

// GET /barbers (Publik; filter optional ?branch_id=... & ?all=true untuk staff/owner)
export const listBarbers = async (req: Request, res: Response): Promise<void> => {
  const isStaff = req.user?.role === 'Admin' || req.user?.role === 'SuperAdmin';
  const showAll = isStaff && req.query.all === 'true';
  const branchId = typeof req.query.branch_id === 'string' && req.query.branch_id.trim() ? req.query.branch_id.trim() : null;

  if (branchId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(branchId)) {
    res.status(400).json({ message: 'branch_id tidak valid' });
    return;
  }

  const conds: string[] = [];
  const params: unknown[] = [];
  if (!showAll) conds.push('bar.is_active = TRUE');
  if (branchId) {
    params.push(branchId);
    conds.push(`bar.branch_id = $${params.length}`);
  }
  const where = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';

  try {
    const r = await pool.query(
      `SELECT bar.barber_id AS id,
              bar.branch_id,
              br.nama_cabang,
              br.kota,
              bar.nama_kapster,
              bar.spesialisasi,
              bar.no_whatsapp,
              bar.pengalaman_tahun,
              bar.bio,
              bar.is_active,
              bar.created_at,
              ROUND(AVG(rv.rating)::numeric, 1)::float AS avg_rating,
              COUNT(rv.review_id)::int AS review_count,
              (SELECT COUNT(*)::int FROM bookings bk WHERE bk.barber_id = bar.barber_id AND bk.status = 'Selesai') AS total_layanan
       FROM barbers bar
       JOIN branches br ON br.branch_id = bar.branch_id
       LEFT JOIN reviews rv ON rv.barber_id = bar.barber_id
       ${where}
       GROUP BY bar.barber_id, br.nama_cabang, br.kota
       ORDER BY bar.is_active DESC, bar.pengalaman_tahun DESC, bar.nama_kapster ASC`,
      params
    );
    res.json({ data: r.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// POST /barbers (Staff / Owner)
export const createBarber = async (req: Request, res: Response): Promise<void> => {
  const body = createBarberSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }
  const d = body.data;

  try {
    const out = await withTx(actorOf(req), async (c) => {
      const br = await c.query('SELECT branch_id, nama_cabang FROM branches WHERE branch_id = $1', [d.branch_id]);
      if (br.rows.length === 0) return { notFoundBranch: true as const };

      const ins = await c.query(
        `INSERT INTO barbers (branch_id, nama_kapster, spesialisasi, no_whatsapp, pengalaman_tahun, bio)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING barber_id AS id, branch_id, nama_kapster, spesialisasi, no_whatsapp, pengalaman_tahun, bio, is_active, created_at`,
        [d.branch_id, d.nama_kapster, d.spesialisasi, d.no_whatsapp ?? '', d.pengalaman_tahun, d.bio]
      );
      return { row: { ...ins.rows[0], nama_cabang: br.rows[0].nama_cabang } };
    });

    if ('notFoundBranch' in out) {
      res.status(404).json({ message: 'Cabang tidak ditemukan' });
      return;
    }
    res.status(201).json({ message: 'Kapster berhasil ditambahkan', data: out.row });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// PATCH /barbers/:id (Staff / Owner)
export const updateBarber = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }
  const body = updateBarberSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }
  const d = body.data;

  try {
    const out = await withTx(actorOf(req), async (c) => {
      if (d.branch_id) {
        const br = await c.query('SELECT 1 FROM branches WHERE branch_id = $1', [d.branch_id]);
        if (br.rows.length === 0) return { notFoundBranch: true as const };
      }

      const upd = await c.query(
        `UPDATE barbers
         SET branch_id = COALESCE($2, branch_id),
             nama_kapster = COALESCE($3, nama_kapster),
             spesialisasi = COALESCE($4, spesialisasi),
             no_whatsapp = COALESCE($5, no_whatsapp),
             pengalaman_tahun = COALESCE($6, pengalaman_tahun),
             bio = COALESCE($7, bio),
             is_active = COALESCE($8, is_active)
         WHERE barber_id = $1
         RETURNING barber_id AS id, branch_id, nama_kapster, spesialisasi, no_whatsapp, pengalaman_tahun, bio, is_active, created_at`,
        [
          id.data.id,
          d.branch_id ?? null,
          d.nama_kapster ?? null,
          d.spesialisasi ?? null,
          d.no_whatsapp ?? null,
          d.pengalaman_tahun ?? null,
          d.bio ?? null,
          d.is_active ?? null,
        ]
      );
      if (upd.rows.length === 0) return { notFound: true as const };
      return { row: upd.rows[0] };
    });

    if ('notFoundBranch' in out) {
      res.status(404).json({ message: 'Cabang tidak ditemukan' });
      return;
    }
    if ('notFound' in out) {
      res.status(404).json({ message: 'Kapster tidak ditemukan' });
      return;
    }
    res.json({ message: 'Data kapster berhasil diperbarui', data: out.row });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// DELETE /barbers/:id (Staff / Owner)
export const deleteBarber = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }
  try {
    const del = await withTx(actorOf(req), async (c) => {
      const r = await c.query('DELETE FROM barbers WHERE barber_id = $1 RETURNING barber_id AS id, nama_kapster', [id.data.id]);
      return r.rows[0] ?? null;
    });
    if (!del) {
      res.status(404).json({ message: 'Kapster tidak ditemukan' });
      return;
    }
    res.json({ message: 'Kapster berhasil dihapus', data: del });
  } catch (err: any) {
    if (err?.code === '23503') {
      res.status(409).json({ message: 'Kapster sudah memiliki riwayat antrean/ulasan, nonaktifkan saja jika tidak bertugas' });
      return;
    }
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

