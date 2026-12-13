import { Request, Response } from 'express';
import crypto from 'crypto';
import pool, { withTx } from '../config/db';
import {
  idParamSchema,
  createProductSchema,
  updateProductSchema,
  createOrderSchema,
  listOrdersQuerySchema,
  updateOrderStatusSchema,
} from '../validators/productSchema';

const actorOf = (req: Request) => ({
  id: req.user!.id,
  role: req.user!.role,
  email: req.user!.email,
  ip: req.ip ?? '0.0.0.0',
});

const PRODUCT_COLS = `
  product_id AS id,
  nama_barang,
  kategori,
  COALESCE(specs, '') AS specs,
  COALESCE(deskripsi_barang, '') AS deskripsi_barang,
  harga_jual::int AS harga_jual,
  stok::int AS stok,
  COALESCE(satuan, 'Pcs') AS satuan,
  COALESCE(image_url, '') AS image_url,
  is_active,
  (is_active AND stok > 0) AS tersedia
`;

const ORDER_COLS = `
  order_id AS id,
  order_code,
  customer_name,
  customer_phone,
  nama_barang,
  kategori,
  qty::int AS qty,
  harga_satuan::int AS harga_satuan,
  total_harga::int AS total_harga,
  status,
  created_at,
  confirmed_by_id,
  COALESCE(confirmed_by_name, '') AS confirmed_by_name,
  COALESCE(confirmed_by_role, '') AS confirmed_by_role,
  confirmed_at
`;

// GET /products  (Publik; admin dapat menyertakan ?all=true untuk melihat produk nonaktif)
export const listProducts = async (req: Request, res: Response): Promise<void> => {
  const isStaff = req.user?.role === 'Admin' || req.user?.role === 'SuperAdmin';
  const showAll = isStaff && req.query.all === 'true';
  try {
    const r = await pool.query(
      `SELECT ${PRODUCT_COLS}
       FROM products
       WHERE deleted_at IS NULL
         ${showAll ? '' : 'AND is_active = TRUE'}
       ORDER BY is_active DESC, nama_barang ASC`
    );
    res.json({ data: r.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// POST /products  (Admin)
export const createProduct = async (req: Request, res: Response): Promise<void> => {
  const body = createProductSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }
  const { nama_barang, kategori, specs, deskripsi_barang, harga_jual, stok, satuan, image_url, is_active } = body.data;

  try {
    const created = await withTx(actorOf(req), async (c) => {
      const r = await c.query(
        `INSERT INTO products (nama_barang, kategori, specs, deskripsi_barang, harga_jual, stok, satuan, image_url, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, COALESCE($9, TRUE))
         RETURNING ${PRODUCT_COLS}`,
        [nama_barang, kategori, specs, deskripsi_barang, harga_jual, stok, satuan, image_url, is_active ?? true]
      );
      return r.rows[0];
    });
    res.status(201).json({ message: 'Produk berhasil ditambahkan', data: created });
  } catch (err: any) {
    if (err?.code === '23505') {
      res.status(409).json({ message: 'Nama produk sudah terdaftar' });
      return;
    }
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// PATCH /products/:id  (Admin)
export const updateProduct = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }
  const body = updateProductSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }

  const allowed = ['nama_barang', 'kategori', 'specs', 'deskripsi_barang', 'harga_jual', 'stok', 'satuan', 'image_url', 'is_active'] as const;
  const fields = allowed
    .filter((k) => body.data[k] !== undefined)
    .map((k) => [k, body.data[k]] as const);

  if (fields.length === 0) {
    res.status(400).json({ message: 'Tidak ada kolom valid untuk diperbarui' });
    return;
  }

  const sets = fields.map(([col], i) => `${col} = $${i + 2}`).join(', ');
  const values = fields.map(([, v]) => v);

  try {
    const updated = await withTx(actorOf(req), async (c) => {
      const r = await c.query(
        `UPDATE products SET ${sets}, updated_at = now() WHERE product_id = $1 AND deleted_at IS NULL RETURNING ${PRODUCT_COLS}`,
        [id.data.id, ...values]
      );
      return r.rows[0] ?? null;
    });
    if (!updated) {
      res.status(404).json({ message: 'Produk tidak ditemukan' });
      return;
    }
    res.json({ message: 'Produk berhasil diperbarui', data: updated });
  } catch (err: any) {
    if (err?.code === '23505') {
      res.status(409).json({ message: 'Nama produk sudah terdaftar' });
      return;
    }
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// DELETE /products/:id  (Admin) - soft delete agar riwayat order tetap aman
export const deleteProduct = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }

  try {
    const deleted = await withTx(actorOf(req), async (c) => {
      const r = await c.query(
        `UPDATE products
         SET is_active = FALSE, deleted_at = now(), updated_at = now()
         WHERE product_id = $1 AND deleted_at IS NULL
         RETURNING product_id AS id, nama_barang`,
        [id.data.id]
      );
      return r.rows[0] ?? null;
    });
    if (!deleted) {
      res.status(404).json({ message: 'Produk tidak ditemukan' });
      return;
    }
    res.json({ message: 'Produk berhasil dihapus (soft delete)', data: deleted });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// POST /products/orders  (User / Customer)
export const createProductOrder = async (req: Request, res: Response): Promise<void> => {
  const body = createOrderSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }
  const { product_id, qty } = body.data;
  const userId = req.user!.id;

  try {
    const out = await withTx(actorOf(req), async (c) => {
      const prodRes = await c.query(
        `SELECT ${PRODUCT_COLS} FROM products WHERE product_id = $1 AND deleted_at IS NULL FOR UPDATE`,
        [product_id]
      );
      const prod = prodRes.rows[0];
      if (!prod) return { error: [404, 'Produk tidak ditemukan'] as const };
      if (!prod.is_active) return { error: [409, 'Produk sedang dinonaktifkan'] as const };
      if (!prod.tersedia || prod.stok <= 0) {
        return { error: [409, 'Stok produk sedang habis'] as const };
      }
      if (prod.stok < qty) {
        return { error: [409, `Stok tidak mencukupi (tersisa ${prod.stok} ${prod.satuan})`] as const };
      }

      const userRes = await c.query(
        'SELECT full_name, no_whatsapp FROM users WHERE user_id = $1 AND is_active = TRUE',
        [userId]
      );
      const cust = userRes.rows[0];
      if (!cust) return { error: [401, 'Akun customer tidak aktif'] as const };

      const nextStok = prod.stok - qty;
      const updatedProd = (
        await c.query(
          `UPDATE products SET stok = $2, updated_at = now() WHERE product_id = $1 RETURNING ${PRODUCT_COLS}`,
          [product_id, nextStok]
        )
      ).rows[0];

      const orderCode = `PRD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const totalHarga = prod.harga_jual * qty;

      const orderRes = await c.query(
        `INSERT INTO product_orders
           (order_code, product_id, user_id, customer_name, customer_phone,
            nama_barang, kategori, qty, harga_satuan, total_harga, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending')
         RETURNING ${ORDER_COLS}`,
        [
          orderCode,
          product_id,
          userId,
          cust.full_name,
          cust.no_whatsapp,
          prod.nama_barang,
          prod.kategori,
          qty,
          prod.harga_jual,
          totalHarga,
        ]
      );

      const order = orderRes.rows[0];
      const pesanNotif = [
        `Pesanan produk baru ${orderCode}`,
        `Pelanggan: ${cust.full_name} (${cust.no_whatsapp})`,
        `Produk: ${prod.nama_barang} x${qty}`,
        `Total: Rp${totalHarga.toLocaleString('id-ID')}`,
      ].join('\n');

      await c.query(
        `INSERT INTO notifikasi (jenis, tujuan, isi_pesan, booking_id)
         SELECT 'PesananProduk', s.telegram_chat_id, LEFT($1, 500), NULL
         FROM setting_operasional s
         WHERE s.setting_id = 1
           AND s.telegram_chat_id IS NOT NULL
           AND s.telegram_chat_id <> ''`,
        [pesanNotif]
      );

      return { order, product: updatedProd };
    });

    if ('error' in out && out.error) {
      res.status(out.error[0]).json({ message: out.error[1] });
      return;
    }

    res.status(201).json({
      message: 'Pesanan produk berhasil dibuat',
      data: out,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

function buildOrderWhere(q: {
  status: string;
  kategori: string;
  search?: string;
  startDate?: string;
  endDate?: string;
}) {
  const conditions: string[] = [];
  const params: unknown[] = [];
  const add = (val: unknown) => {
    params.push(val);
    return `$${params.length}`;
  };

  if (q.status !== 'all') conditions.push(`status = ${add(q.status)}`);
  if (q.kategori !== 'all') conditions.push(`kategori = ${add(q.kategori)}`);
  if (q.search) {
    const p = add(`%${q.search}%`);
    conditions.push(`(order_code ILIKE ${p} OR customer_name ILIKE ${p} OR customer_phone ILIKE ${p} OR nama_barang ILIKE ${p})`);
  }
  if (q.startDate) conditions.push(`(created_at AT TIME ZONE 'Asia/Jakarta')::date >= ${add(q.startDate)}::date`);
  if (q.endDate) conditions.push(`(created_at AT TIME ZONE 'Asia/Jakarta')::date <= ${add(q.endDate)}::date`);

  return {
    where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

// GET /products/orders/export  (Admin, SuperAdmin)
export const exportProductOrders = async (req: Request, res: Response): Promise<void> => {
  const q = listOrdersQuerySchema.safeParse(req.query);
  if (!q.success) {
    res.status(400).json({ message: q.error.issues[0].message });
    return;
  }
  const { where, params } = buildOrderWhere(q.data);
  try {
    const r = await pool.query(
      `SELECT ${ORDER_COLS} FROM product_orders ${where} ORDER BY created_at DESC`,
      params
    );
    res.json({ data: r.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// GET /products/orders  (Admin, SuperAdmin)
export const listProductOrders = async (req: Request, res: Response): Promise<void> => {
  const q = listOrdersQuerySchema.safeParse(req.query);
  if (!q.success) {
    res.status(400).json({ message: q.error.issues[0].message });
    return;
  }
  const { page, limit } = q.data;
  const { where, params } = buildOrderWhere(q.data);

  try {
    const summarySql = `
      SELECT COUNT(*)::int AS total_orders,
             COALESCE(SUM(qty) FILTER (WHERE status <> 'dibatalkan'), 0)::int AS total_qty,
             COALESCE(SUM(total_harga) FILTER (WHERE status = 'selesai'), 0)::int AS total_revenue,
             COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_count
      FROM product_orders ${where}`;

    const limitParam = `$${params.length + 1}`;
    const offsetParam = `$${params.length + 2}`;
    const listSql = `
      SELECT ${ORDER_COLS}
      FROM product_orders ${where}
      ORDER BY created_at DESC
      LIMIT ${limitParam} OFFSET ${offsetParam}`;

    const [sumRes, listRes] = await Promise.all([
      pool.query(summarySql, params),
      pool.query(listSql, [...params, limit, (page - 1) * limit]),
    ]);

    const s = sumRes.rows[0];
    const total = Number(s?.total_orders || 0);

    res.json({
      data: listRes.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      summary: {
        totalOrders: total,
        totalQty: Number(s?.total_qty || 0),
        totalRevenue: Number(s?.total_revenue || 0),
        pendingCount: Number(s?.pending_count || 0),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// PATCH /products/orders/:id/status  (Admin)
export const updateProductOrderStatus = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }
  const body = updateOrderStatusSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }
  const nextStatus = body.data.status;

  try {
    const out = await withTx(actorOf(req), async (c) => {
      const ordRes = await c.query(
        'SELECT order_id AS id, product_id, qty::int AS qty, status FROM product_orders WHERE order_id = $1 FOR UPDATE',
        [id.data.id]
      );
      const ord = ordRes.rows[0];
      if (!ord) return { error: [404, 'Pesanan produk tidak ditemukan'] as const };
      if (ord.status === nextStatus) return { order: ord };

      if (ord.status !== 'dibatalkan' && nextStatus === 'dibatalkan') {
        await c.query(
          'UPDATE products SET stok = stok + $2, updated_at = now() WHERE product_id = $1',
          [ord.product_id, ord.qty]
        );
      } else if (ord.status === 'dibatalkan' && nextStatus !== 'dibatalkan') {
        const prodRes = await c.query(
          'SELECT stok::int AS stok FROM products WHERE product_id = $1 FOR UPDATE',
          [ord.product_id]
        );
        const prod = prodRes.rows[0];
        if (!prod || prod.stok < ord.qty) {
          return { error: [409, 'Stok produk tidak mencukupi untuk mengaktifkan pesanan kembali'] as const };
        }
        await c.query(
          'UPDATE products SET stok = stok - $2, updated_at = now() WHERE product_id = $1',
          [ord.product_id, ord.qty]
        );
      }

      const actorRoleLabel = req.user!.isOwner ? 'Owner' : 'Staff';
      const actorRow = (await c.query('SELECT full_name FROM admin WHERE admin_id = $1', [req.user!.id])).rows[0];
      const confirmedByName = String(actorRow?.full_name || req.user!.email || actorRoleLabel).trim();

      const updRes =
        nextStatus === 'pending'
          ? await c.query(
              `UPDATE product_orders
               SET status = $2, confirmed_by_id = NULL, confirmed_by_name = '', confirmed_by_role = '', confirmed_at = NULL, updated_at = now()
               WHERE order_id = $1 RETURNING ${ORDER_COLS}`,
              [id.data.id, nextStatus]
            )
          : await c.query(
              `UPDATE product_orders
               SET status = $2, confirmed_by_id = $3, confirmed_by_name = $4, confirmed_by_role = $5, confirmed_at = now(), updated_at = now()
               WHERE order_id = $1 RETURNING ${ORDER_COLS}`,
              [id.data.id, nextStatus, req.user!.id, confirmedByName, actorRoleLabel]
            );
      return { order: updRes.rows[0] };
    });

    if ('error' in out && out.error) {
      res.status(out.error[0]).json({ message: out.error[1] });
      return;
    }
    res.json({ message: 'Status pesanan produk diperbarui', data: out.order });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};
