import { Request, Response } from 'express';
import pool, { withTx } from '../config/db';
import { idParamSchema, createReviewSchema, replyReviewSchema } from '../validators/reviewSchema';

const actorOf = (req: Request) => ({
  id: req.user!.id,
  role: req.user!.role,
  email: req.user!.email,
  ip: req.ip ?? '0.0.0.0',
});

// GET /reviews (Publik) - ulasan pelanggan + ringkasan rating
export const listReviews = async (req: Request, res: Response): Promise<void> => {
  const branchId = typeof req.query.branch_id === 'string' && req.query.branch_id.trim() ? req.query.branch_id.trim() : null;
  const barberId = typeof req.query.barber_id === 'string' && req.query.barber_id.trim() ? req.query.barber_id.trim() : null;
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if ((branchId && !uuidRe.test(branchId)) || (barberId && !uuidRe.test(barberId))) {
    res.status(400).json({ message: 'Parameter ID filter tidak valid' });
    return;
  }

  const conds: string[] = [];
  const params: unknown[] = [];
  if (branchId) {
    params.push(branchId);
    conds.push(`rv.branch_id = $${params.length}`);
  }
  if (barberId) {
    params.push(barberId);
    conds.push(`rv.barber_id = $${params.length}`);
  }
  const where = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';

  try {
    const [listRes, summaryRes] = await Promise.all([
      pool.query(
        `SELECT rv.review_id AS id,
                rv.booking_id,
                rv.order_id,
                COALESCE(rv.product_id, po.product_id) AS product_id,
                CASE WHEN rv.order_id IS NOT NULL THEN 'produk' ELSE 'layanan' END AS review_type,
                rv.rating::int AS rating,
                rv.tags,
                rv.komentar,
                COALESCE(rv.admin_reply, '') AS admin_reply,
                rv.admin_reply_at,
                COALESCE(rv.admin_reply_by, '') AS admin_reply_by,
                rv.created_at,
                split_part(u.full_name, ' ', 1) AS customer_name,
                u.full_name AS customer_full_name,
                br.branch_id,
                br.nama_cabang,
                bar.barber_id,
                bar.nama_kapster,
                COALESCE(t.nama_treatment, pr.nama_barang, po.nama_barang) AS treatment
         FROM reviews rv
         JOIN users u ON u.user_id = rv.customer_id
         LEFT JOIN branches br ON br.branch_id = rv.branch_id
         LEFT JOIN barbers bar ON bar.barber_id = rv.barber_id
         LEFT JOIN treatments t ON t.treatment_id = rv.treatment_id
         LEFT JOIN product_orders po ON po.order_id = rv.order_id
         LEFT JOIN products pr ON pr.product_id = COALESCE(rv.product_id, po.product_id)
         ${where}
         ORDER BY rv.created_at DESC
         LIMIT 100`,
        params
      ),
      pool.query(
        `SELECT COUNT(*)::int AS total_reviews,
                COALESCE(ROUND(AVG(rating)::numeric, 1), 0)::float AS average_rating,
                COUNT(*) FILTER (WHERE rating = 5)::int AS star_5,
                COUNT(*) FILTER (WHERE rating = 4)::int AS star_4,
                COUNT(*) FILTER (WHERE rating = 3)::int AS star_3,
                COUNT(*) FILTER (WHERE rating = 2)::int AS star_2,
                COUNT(*) FILTER (WHERE rating = 1)::int AS star_1
         FROM reviews rv
         ${where}`,
        params
      ),
    ]);

    const isStaff = req.user?.role === 'Admin' || req.user?.role === 'SuperAdmin';
    const data = listRes.rows.map((r) => ({
      id: r.id,
      booking_id: r.booking_id ?? null,
      order_id: r.order_id ?? null,
      product_id: r.product_id ?? null,
      review_type: r.review_type === 'produk' ? 'produk' : 'layanan',
      rating: r.rating,
      tags: Array.isArray(r.tags) ? r.tags : [],
      komentar: r.komentar,
      admin_reply: r.admin_reply || '',
      admin_reply_at: r.admin_reply_at ?? null,
      admin_reply_by: r.admin_reply_by || '',
      created_at: r.created_at,
      customer_name: isStaff ? r.customer_full_name : r.customer_name,
      branch_id: r.branch_id,
      nama_cabang: r.nama_cabang,
      barber_id: r.barber_id,
      nama_kapster: r.nama_kapster,
      treatment: r.treatment,
    }));

    const s = summaryRes.rows[0];
    res.json({
      data,
      summary: {
        total_reviews: Number(s?.total_reviews || 0),
        average_rating: Number(s?.average_rating || 0),
        distribution: {
          5: Number(s?.star_5 || 0),
          4: Number(s?.star_4 || 0),
          3: Number(s?.star_3 || 0),
          2: Number(s?.star_2 || 0),
          1: Number(s?.star_1 || 0),
        },
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// POST /reviews (Customer) - kirim rating & review untuk layanan atau produk Selesai milik sendiri
export const createReview = async (req: Request, res: Response): Promise<void> => {
  const body = createReviewSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }
  const { booking_id, order_id, rating, tags, komentar } = body.data;
  const customerId = req.user!.id;

  try {
    const out = await withTx(actorOf(req), async (c) => {
      if (booking_id) {
        const bkRes = await c.query(
          `SELECT booking_id, customer_id, branch_id, barber_id, treatment_id, status
           FROM bookings WHERE booking_id = $1`,
          [booking_id]
        );
        const bk = bkRes.rows[0];
        if (!bk || bk.customer_id !== customerId) {
          return { error: [404, 'Riwayat kunjungan tidak ditemukan'] as const };
        }
        if (bk.status !== 'Selesai') {
          return { error: [409, 'Ulasan hanya dapat diberikan untuk layanan yang sudah selesai'] as const };
        }

        const ins = await c.query(
          `INSERT INTO reviews (booking_id, customer_id, branch_id, barber_id, treatment_id, rating, tags, komentar)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           RETURNING review_id AS id, booking_id, order_id, product_id, rating, tags, komentar, created_at`,
          [booking_id, customerId, bk.branch_id, bk.barber_id, bk.treatment_id, rating, tags, komentar]
        );
        return { data: ins.rows[0] };
      }

      const ordRes = await c.query(
        `SELECT order_id, product_id, user_id, status
         FROM product_orders WHERE order_id = $1`,
        [order_id]
      );
      const ord = ordRes.rows[0];
      if (!ord || ord.user_id !== customerId) {
        return { error: [404, 'Riwayat pembelian produk tidak ditemukan'] as const };
      }
      if (String(ord.status || '').toLowerCase() !== 'selesai') {
        return { error: [409, 'Ulasan hanya dapat diberikan untuk pesanan produk yang sudah selesai'] as const };
      }

      const ins = await c.query(
        `INSERT INTO reviews (order_id, product_id, customer_id, rating, tags, komentar)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING review_id AS id, booking_id, order_id, product_id, rating, tags, komentar, created_at`,
        [order_id, ord.product_id, customerId, rating, tags, komentar]
      );
      return { data: ins.rows[0] };
    });

    if ('error' in out && out.error) {
      res.status(out.error[0]).json({ message: out.error[1] });
      return;
    }
    res.status(201).json({ message: 'Terima kasih atas rating dan ulasan Anda!', data: out.data });
  } catch (err: any) {
    if (err?.code === '23505') {
      res.status(409).json({
        message: order_id
          ? 'Anda sudah memberikan ulasan untuk pesanan produk ini'
          : 'Anda sudah memberikan ulasan untuk kunjungan ini',
      });
      return;
    }
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// PATCH /reviews/:id/reply (Admin, SuperAdmin) - balas ulasan pelanggan
export const replyReview = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }
  const body = replyReviewSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }

  const replyBy = req.user!.isOwner ? 'Owner' : 'Staff';
  try {
    const updated = await withTx(actorOf(req), async (c) => {
      const r = await c.query(
        `UPDATE reviews
         SET admin_reply = $2,
             admin_reply_at = now_wib(),
             admin_reply_by = $3
         WHERE review_id = $1
         RETURNING review_id AS id, admin_reply, admin_reply_at, admin_reply_by`,
        [id.data.id, body.data.reply, replyBy]
      );
      return r.rows[0] ?? null;
    });
    if (!updated) {
      res.status(404).json({ message: 'Ulasan tidak ditemukan' });
      return;
    }
    res.json({ message: 'Balasan ulasan berhasil disimpan', data: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

