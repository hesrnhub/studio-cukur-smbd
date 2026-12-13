import { Request, Response } from 'express';
import crypto from 'crypto';
import pool, { withTx } from '../config/db';
import {
  idParamSchema,
  createSupplierSchema,
  updateSupplierSchema,
  createRestockSchema,
  createResellerSchema,
  updateResellerSchema,
  createResellerOrderSchema,
  updateResellerOrderStatusSchema,
} from '../validators/supplierResellerSchema';

const actorOf = (req: Request) => ({
  id: req.user!.id,
  role: req.user!.role,
  email: req.user!.email,
  ip: req.ip ?? '0.0.0.0',
});

// ================= SUPPLIERS =================

export const listSuppliers = async (req: Request, res: Response): Promise<void> => {
  const kat = typeof req.query.kategori === 'string' ? req.query.kategori.trim().toLowerCase() : '';
  const where = kat === 'produk' || kat === 'inventaris' ? 'WHERE s.kategori = $1' : '';
  const params = where ? [kat] : [];
  try {
    const r = await pool.query(
      `SELECT s.supplier_id AS id, s.nama_supplier, s.kategori, s.kontak_pic, s.no_whatsapp, s.email, s.alamat, s.catatan,
              s.is_active, s.created_at,
              COUNT(pr.restock_id)::int AS total_restock,
              COALESCE(SUM(pr.qty), 0)::int AS total_unit_masuk
       FROM suppliers s
       LEFT JOIN product_restocks pr ON pr.supplier_id = s.supplier_id
       ${where}
       GROUP BY s.supplier_id
       ORDER BY s.is_active DESC, s.nama_supplier ASC`,
      params
    );
    res.json({ data: r.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

export const createSupplier = async (req: Request, res: Response): Promise<void> => {
  const body = createSupplierSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }
  const d = body.data;
  try {
    const created = await withTx(actorOf(req), async (c) => {
      const r = await c.query(
        `INSERT INTO suppliers (nama_supplier, kategori, kontak_pic, no_whatsapp, email, alamat, catatan)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING supplier_id AS id, nama_supplier, kategori, kontak_pic, no_whatsapp, email, alamat, catatan, is_active, created_at`,
        [d.nama_supplier, d.kategori, d.kontak_pic, d.no_whatsapp ?? '', d.email, d.alamat, d.catatan]
      );
      return r.rows[0];
    });
    res.status(201).json({ message: 'Supplier berhasil ditambahkan', data: created });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

export const updateSupplier = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }
  const body = updateSupplierSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }
  const d = body.data;
  try {
    const updated = await withTx(actorOf(req), async (c) => {
      const r = await c.query(
        `UPDATE suppliers
         SET nama_supplier = COALESCE($2, nama_supplier),
             kategori = COALESCE($3, kategori),
             kontak_pic = COALESCE($4, kontak_pic),
             no_whatsapp = COALESCE($5, no_whatsapp),
             email = COALESCE($6, email),
             alamat = COALESCE($7, alamat),
             catatan = COALESCE($8, catatan),
             is_active = COALESCE($9, is_active)
         WHERE supplier_id = $1
         RETURNING supplier_id AS id, nama_supplier, kategori, kontak_pic, no_whatsapp, email, alamat, catatan, is_active, created_at`,
        [
          id.data.id,
          d.nama_supplier ?? null,
          d.kategori ?? null,
          d.kontak_pic ?? null,
          d.no_whatsapp ?? null,
          d.email ?? null,
          d.alamat ?? null,
          d.catatan ?? null,
          d.is_active ?? null,
        ]
      );
      return r.rows[0] ?? null;
    });
    if (!updated) {
      res.status(404).json({ message: 'Supplier tidak ditemukan' });
      return;
    }
    res.json({ message: 'Supplier berhasil diperbarui', data: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

export const deleteSupplier = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }
  try {
    const deleted = await withTx(actorOf(req), async (c) => {
      const r = await c.query('DELETE FROM suppliers WHERE supplier_id = $1 RETURNING supplier_id AS id, nama_supplier', [id.data.id]);
      return r.rows[0] ?? null;
    });
    if (!deleted) {
      res.status(404).json({ message: 'Supplier tidak ditemukan' });
      return;
    }
    res.json({ message: 'Supplier berhasil dihapus', data: deleted });
  } catch (err: any) {
    if (err?.code === '23503') {
      res.status(409).json({ message: 'Supplier memiliki riwayat restok, nonaktifkan saja jika tidak digunakan' });
      return;
    }
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

export const listRestocks = async (_req: Request, res: Response): Promise<void> => {
  try {
    const r = await pool.query(
      `SELECT pr.restock_id AS id, pr.restock_code, pr.supplier_id, s.nama_supplier, s.kategori AS supplier_kategori,
              pr.target_type, pr.product_id, pr.inventaris_id,
              COALESCE(p.nama_barang, inv.nama_barang, '-') AS nama_barang,
              COALESCE(p.satuan, inv.satuan, 'Unit') AS satuan,
              pr.qty::int AS qty, pr.harga_beli_satuan::int AS harga_beli_satuan,
              pr.total_biaya::int AS total_biaya, pr.catatan, pr.created_at
       FROM product_restocks pr
       JOIN suppliers s ON s.supplier_id = pr.supplier_id
       LEFT JOIN products p ON p.product_id = pr.product_id
       LEFT JOIN inventaris inv ON inv.inventaris_id = pr.inventaris_id
       ORDER BY pr.created_at DESC
       LIMIT 200`
    );
    res.json({ data: r.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

export const createRestock = async (req: Request, res: Response): Promise<void> => {
  const body = createRestockSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }
  const { supplier_id, product_id, inventaris_id, qty, harga_beli_satuan, catatan } = body.data;

  try {
    const out = await withTx(actorOf(req), async (c) => {
      const sup = await c.query(
        'SELECT supplier_id, nama_supplier, kategori, is_active FROM suppliers WHERE supplier_id = $1',
        [supplier_id]
      );
      if (sup.rows.length === 0) return { error: [404, 'Supplier tidak ditemukan'] as const };
      if (!sup.rows[0].is_active) return { error: [409, 'Supplier sedang nonaktif'] as const };

      const targetType = sup.rows[0].kategori === 'inventaris' || (inventaris_id && !product_id) ? 'inventaris' : 'produk';
      const restockCode = `RST-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const totalBiaya = qty * harga_beli_satuan;

      if (targetType === 'inventaris') {
        if (!inventaris_id) return { error: [400, 'Pilih barang inventaris untuk supplier inventaris'] as const };
        const inv = await c.query(
          'SELECT inventaris_id, nama_barang, jumlah::int AS jumlah, satuan FROM inventaris WHERE inventaris_id = $1 FOR UPDATE',
          [inventaris_id]
        );
        if (inv.rows.length === 0) return { error: [404, 'Barang inventaris tidak ditemukan'] as const };

        await c.query('UPDATE inventaris SET jumlah = jumlah + $2 WHERE inventaris_id = $1', [inventaris_id, qty]);

        const ins = await c.query(
          `INSERT INTO product_restocks (restock_code, supplier_id, product_id, inventaris_id, target_type, qty, harga_beli_satuan, total_biaya, catatan, created_by)
           VALUES ($1, $2, NULL, $3, 'inventaris', $4, $5, $6, $7, $8)
           RETURNING restock_id AS id, restock_code, supplier_id, product_id, inventaris_id, target_type, qty, harga_beli_satuan, total_biaya, catatan, created_at`,
          [restockCode, supplier_id, inventaris_id, qty, harga_beli_satuan, totalBiaya, catatan, req.user!.id]
        );
        return {
          data: {
            ...ins.rows[0],
            nama_supplier: sup.rows[0].nama_supplier,
            supplier_kategori: sup.rows[0].kategori,
            nama_barang: inv.rows[0].nama_barang,
            satuan: inv.rows[0].satuan,
            stok_baru: inv.rows[0].jumlah + qty,
          },
        };
      }

      if (!product_id) return { error: [400, 'Pilih produk untuk supplier produk'] as const };
      const prod = await c.query(
        'SELECT product_id, nama_barang, stok::int AS stok, satuan FROM products WHERE product_id = $1 AND deleted_at IS NULL FOR UPDATE',
        [product_id]
      );
      if (prod.rows.length === 0) return { error: [404, 'Produk tidak ditemukan'] as const };

      await c.query('UPDATE products SET stok = stok + $2, updated_at = now() WHERE product_id = $1', [product_id, qty]);

      const ins = await c.query(
        `INSERT INTO product_restocks (restock_code, supplier_id, product_id, inventaris_id, target_type, qty, harga_beli_satuan, total_biaya, catatan, created_by)
         VALUES ($1, $2, $3, NULL, 'produk', $4, $5, $6, $7, $8)
         RETURNING restock_id AS id, restock_code, supplier_id, product_id, inventaris_id, target_type, qty, harga_beli_satuan, total_biaya, catatan, created_at`,
        [restockCode, supplier_id, product_id, qty, harga_beli_satuan, totalBiaya, catatan, req.user!.id]
      );
      return {
        data: {
          ...ins.rows[0],
          nama_supplier: sup.rows[0].nama_supplier,
          supplier_kategori: sup.rows[0].kategori,
          nama_barang: prod.rows[0].nama_barang,
          satuan: prod.rows[0].satuan,
          stok_baru: prod.rows[0].stok + qty,
        },
      };
    });

    if ('error' in out && out.error) {
      res.status(out.error[0]).json({ message: out.error[1] });
      return;
    }
    res.status(201).json({ message: 'Restok dari supplier berhasil dicatat dan stok bertambah', data: out.data });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// ================= RESELLERS =================

export const listResellers = async (_req: Request, res: Response): Promise<void> => {
  try {
    const r = await pool.query(
      `SELECT rs.reseller_id AS id, rs.nama_reseller, rs.nama_toko, rs.no_whatsapp, rs.kota,
              rs.diskon_persen::int AS diskon_persen, rs.is_active, rs.created_at,
              COUNT(ro.reseller_order_id) FILTER (WHERE ro.status <> 'dibatalkan')::int AS total_orders,
              COALESCE(SUM(ro.total_harga) FILTER (WHERE ro.status = 'selesai'), 0)::int AS total_belanja
       FROM resellers rs
       LEFT JOIN reseller_orders ro ON ro.reseller_id = rs.reseller_id
       GROUP BY rs.reseller_id
       ORDER BY rs.is_active DESC, rs.nama_reseller ASC`
    );
    res.json({ data: r.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

export const createReseller = async (req: Request, res: Response): Promise<void> => {
  const body = createResellerSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }
  const d = body.data;
  try {
    const created = await withTx(actorOf(req), async (c) => {
      const r = await c.query(
        `INSERT INTO resellers (nama_reseller, nama_toko, no_whatsapp, kota, diskon_persen)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING reseller_id AS id, nama_reseller, nama_toko, no_whatsapp, kota, diskon_persen, is_active, created_at`,
        [d.nama_reseller, d.nama_toko, d.no_whatsapp ?? '', d.kota, d.diskon_persen]
      );
      return r.rows[0];
    });
    res.status(201).json({ message: 'Reseller berhasil ditambahkan', data: created });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

export const updateReseller = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }
  const body = updateResellerSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }
  const d = body.data;
  try {
    const updated = await withTx(actorOf(req), async (c) => {
      const r = await c.query(
        `UPDATE resellers
         SET nama_reseller = COALESCE($2, nama_reseller),
             nama_toko = COALESCE($3, nama_toko),
             no_whatsapp = COALESCE($4, no_whatsapp),
             kota = COALESCE($5, kota),
             diskon_persen = COALESCE($6, diskon_persen),
             is_active = COALESCE($7, is_active)
         WHERE reseller_id = $1
         RETURNING reseller_id AS id, nama_reseller, nama_toko, no_whatsapp, kota, diskon_persen, is_active, created_at`,
        [
          id.data.id,
          d.nama_reseller ?? null,
          d.nama_toko ?? null,
          d.no_whatsapp ?? null,
          d.kota ?? null,
          d.diskon_persen ?? null,
          d.is_active ?? null,
        ]
      );
      return r.rows[0] ?? null;
    });
    if (!updated) {
      res.status(404).json({ message: 'Reseller tidak ditemukan' });
      return;
    }
    res.json({ message: 'Data reseller berhasil diperbarui', data: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

export const deleteReseller = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }
  try {
    const deleted = await withTx(actorOf(req), async (c) => {
      const r = await c.query('DELETE FROM resellers WHERE reseller_id = $1 RETURNING reseller_id AS id, nama_reseller', [id.data.id]);
      return r.rows[0] ?? null;
    });
    if (!deleted) {
      res.status(404).json({ message: 'Reseller tidak ditemukan' });
      return;
    }
    res.json({ message: 'Reseller berhasil dihapus', data: deleted });
  } catch (err: any) {
    if (err?.code === '23503') {
      res.status(409).json({ message: 'Reseller memiliki riwayat order, nonaktifkan saja jika tidak bermitra lagi' });
      return;
    }
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

export const listResellerOrders = async (_req: Request, res: Response): Promise<void> => {
  try {
    const r = await pool.query(
      `SELECT ro.reseller_order_id AS id, ro.order_code, ro.reseller_id,
              rs.nama_reseller, rs.nama_toko, rs.diskon_persen::int AS diskon_persen,
              ro.product_id, p.nama_barang, p.satuan,
              ro.qty::int AS qty, ro.harga_satuan::int AS harga_satuan,
              ro.total_harga::int AS total_harga, ro.status, ro.catatan, ro.created_at
       FROM reseller_orders ro
       JOIN resellers rs ON rs.reseller_id = ro.reseller_id
       JOIN products p ON p.product_id = ro.product_id
       ORDER BY ro.created_at DESC
       LIMIT 200`
    );
    res.json({ data: r.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

export const createResellerOrder = async (req: Request, res: Response): Promise<void> => {
  const body = createResellerOrderSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }
  const { reseller_id, product_id, qty, harga_satuan, catatan } = body.data;

  try {
    const out = await withTx(actorOf(req), async (c) => {
      const rsRes = await c.query(
        'SELECT reseller_id, nama_reseller, nama_toko, diskon_persen, is_active FROM resellers WHERE reseller_id = $1',
        [reseller_id]
      );
      const rs = rsRes.rows[0];
      if (!rs) return { error: [404, 'Reseller tidak ditemukan'] as const };
      if (!rs.is_active) return { error: [409, 'Reseller sedang nonaktif'] as const };

      const prodRes = await c.query(
        'SELECT product_id, nama_barang, harga_jual::int AS harga_jual, stok::int AS stok, satuan FROM products WHERE product_id = $1 FOR UPDATE',
        [product_id]
      );
      const prod = prodRes.rows[0];
      if (!prod) return { error: [404, 'Produk tidak ditemukan'] as const };
      if (prod.stok < qty) {
        return { error: [409, `Stok tidak mencukupi (tersisa ${prod.stok} ${prod.satuan})`] as const };
      }

      const unitPrice =
        harga_satuan !== undefined
          ? harga_satuan
          : Math.round((prod.harga_jual * (100 - Number(rs.diskon_persen || 0))) / 100);
      const totalHarga = unitPrice * qty;

      await c.query('UPDATE products SET stok = stok - $2, updated_at = now() WHERE product_id = $1', [product_id, qty]);

      const orderCode = `RSL-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const ins = await c.query(
        `INSERT INTO reseller_orders (order_code, reseller_id, product_id, qty, harga_satuan, total_harga, status, catatan, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, 'selesai', $7, $8)
         RETURNING reseller_order_id AS id, order_code, reseller_id, product_id, qty, harga_satuan, total_harga, status, catatan, created_at`,
        [orderCode, reseller_id, product_id, qty, unitPrice, totalHarga, catatan, req.user!.id]
      );
      return {
        data: {
          ...ins.rows[0],
          nama_reseller: rs.nama_reseller,
          nama_toko: rs.nama_toko,
          nama_barang: prod.nama_barang,
          satuan: prod.satuan,
        },
      };
    });

    if ('error' in out && out.error) {
      res.status(out.error[0]).json({ message: out.error[1] });
      return;
    }
    res.status(201).json({ message: 'Order reseller berhasil dibuat dan stok produk diperbarui', data: out.data });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

export const updateResellerOrderStatus = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }
  const body = updateResellerOrderStatusSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }
  const nextStatus = body.data.status;

  try {
    const out = await withTx(actorOf(req), async (c) => {
      const ordRes = await c.query(
        'SELECT reseller_order_id AS id, product_id, qty::int AS qty, status FROM reseller_orders WHERE reseller_order_id = $1 FOR UPDATE',
        [id.data.id]
      );
      const ord = ordRes.rows[0];
      if (!ord) return { error: [404, 'Order reseller tidak ditemukan'] as const };
      if (ord.status === nextStatus) return { order: ord };

      if (ord.status !== 'dibatalkan' && nextStatus === 'dibatalkan') {
        await c.query('UPDATE products SET stok = stok + $2, updated_at = now() WHERE product_id = $1', [ord.product_id, ord.qty]);
      } else if (ord.status === 'dibatalkan' && nextStatus !== 'dibatalkan') {
        const prod = (await c.query('SELECT stok::int AS stok FROM products WHERE product_id = $1 FOR UPDATE', [ord.product_id])).rows[0];
        if (!prod || prod.stok < ord.qty) {
          return { error: [409, 'Stok produk tidak mencukupi untuk mengaktifkan order kembali'] as const };
        }
        await c.query('UPDATE products SET stok = stok - $2, updated_at = now() WHERE product_id = $1', [ord.product_id, ord.qty]);
      }

      const upd = await c.query(
        `UPDATE reseller_orders SET status = $2 WHERE reseller_order_id = $1
         RETURNING reseller_order_id AS id, order_code, status`,
        [id.data.id, nextStatus]
      );
      return { order: upd.rows[0] };
    });

    if ('error' in out && out.error) {
      res.status(out.error[0]).json({ message: out.error[1] });
      return;
    }
    res.json({ message: 'Status order reseller diperbarui', data: out.order });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

