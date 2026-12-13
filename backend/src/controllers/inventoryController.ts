import { Request, Response } from 'express';
import pool, { withTx } from '../config/db';
import {
  idParamSchema,
  listInventoryQuerySchema,
  createInventorySchema,
  updateInventorySchema,
} from '../validators/inventorySchema';

const actorOf = (req: Request) => ({
  id: req.user!.id,
  role: req.user!.role,
  email: req.user!.email,
  ip: req.ip ?? '0.0.0.0',
});

const INVENTORY_SELECT = `
  SELECT inventaris_id AS id, nama_barang, kategori, kondisi, satuan, jumlah
  FROM inventaris`;

// GET /inventories  (Admin, SuperAdmin)
export const listInventory = async (req: Request, res: Response): Promise<void> => {
  const q = listInventoryQuerySchema.safeParse(req.query);
  if (!q.success) {
    res.status(400).json({ message: q.error.issues[0].message });
    return;
  }

  const { kategori, kondisi, search } = q.data;
  const conditions: string[] = [];
  const params: any[] = [];

  if (kategori && kategori.toLowerCase() !== 'all') {
    params.push(kategori);
    conditions.push(`LOWER(kategori) = LOWER($${params.length})`);
  }
  if (kondisi && kondisi !== 'all') {
    params.push(kondisi);
    conditions.push(`kondisi = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    conditions.push(`(nama_barang ILIKE $${params.length} OR kategori ILIKE $${params.length})`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const r = await pool.query(`${INVENTORY_SELECT} ${where} ORDER BY kategori, nama_barang`, params);
    res.json({ data: r.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// POST /inventories  (Admin, SuperAdmin)
export const createInventory = async (req: Request, res: Response): Promise<void> => {
  const body = createInventorySchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }

  const { nama_barang, kategori, kondisi, satuan, jumlah } = body.data;

  try {
    const created = await withTx(actorOf(req), async (c) => {
      const ins = await c.query(
        `INSERT INTO inventaris (nama_barang, kategori, kondisi, satuan, jumlah)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING inventaris_id AS id, nama_barang, kategori, kondisi, satuan, jumlah`,
        [nama_barang, kategori, kondisi, satuan, jumlah]
      );
      return ins.rows[0];
    });

    res.status(201).json({ message: 'Barang inventaris berhasil ditambahkan', data: created });
  } catch (err: any) {
    if (err?.code === '23505') {
      res.status(409).json({ message: 'Nama barang sudah terdaftar' });
      return;
    }
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// PATCH /inventories/:id  (Admin, SuperAdmin)
export const updateInventory = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }

  const body = updateInventorySchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }

  const fields = body.data;
  const sets: string[] = [];
  const params: any[] = [];

  (Object.keys(fields) as (keyof typeof fields)[]).forEach((key) => {
    if (fields[key] !== undefined) {
      params.push(fields[key]);
      sets.push(`${key} = $${params.length}`);
    }
  });

  params.push(id.data.id);

  try {
    const updated = await withTx(actorOf(req), async (c) => {
      const r = await c.query(
        `UPDATE inventaris
         SET ${sets.join(', ')}
         WHERE inventaris_id = $${params.length}
         RETURNING inventaris_id AS id, nama_barang, kategori, kondisi, satuan, jumlah`,
        params
      );
      return r.rows[0] ?? null;
    });

    if (!updated) {
      res.status(404).json({ message: 'Barang inventaris tidak ditemukan' });
      return;
    }

    res.json({ message: 'Data inventaris diperbarui', data: updated });
  } catch (err: any) {
    if (err?.code === '23505') {
      res.status(409).json({ message: 'Nama barang sudah terdaftar' });
      return;
    }
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// DELETE /inventories/:id  (Admin, SuperAdmin)
export const deleteInventory = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }

  try {
    const deleted = await withTx(actorOf(req), async (c) => {
      const r = await c.query(
        `DELETE FROM inventaris
         WHERE inventaris_id = $1
         RETURNING inventaris_id AS id, nama_barang`,
        [id.data.id]
      );
      return r.rows[0] ?? null;
    });

    if (!deleted) {
      res.status(404).json({ message: 'Barang inventaris tidak ditemukan' });
      return;
    }

    res.json({ message: 'Barang inventaris dihapus', data: deleted });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};
