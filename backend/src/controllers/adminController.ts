import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import pool, { withTx } from '../config/db';
import {
  createAdminSchema,
  idParamSchema,
  listAdminsQuerySchema,
  updateAdminProfileSchema,
  setStatusSchema,
} from '../validators/adminSchema';
import { emailDomainExists } from '../services/emailDomain';
import { buatTokenReset } from '../services/resetToken';
import { sendInviteEmail, sendAdminResetEmail } from '../services/mailer';

const BCRYPT_ROUNDS = 12;
const UNDANGAN_MENIT = 24 * 60;
const ADMIN_FIELDS = 'admin_id AS id, username, full_name, email, no_whatsapp, branch_id, COALESCE(is_owner, FALSE) AS is_owner, is_active, last_login, created_at';

const actorOf = (req: Request) => ({
  id: req.user!.id,
  role: req.user!.role,
  email: req.user!.email,
  ip: req.ip ?? '0.0.0.0',
});

const serverError = (res: Response, err: unknown): void => {
  console.error(err);
  res.status(500).json({ message: 'Terjadi kesalahan server' });
};

// POST /admins  (SuperAdmin) - daftarkan admin baru, undangan atur password dikirim ke emailnya
export const createAdmin = async (req: Request, res: Response): Promise<void> => {
  const body = createAdminSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({
      message: body.error.issues[0].message,
      errors: body.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    });
    return;
  }
  const { username, full_name, email, no_whatsapp, branch_id } = body.data;

  try {
    // Domain email harus punya mail server
    if (!(await emailDomainExists(email))) {
      res.status(400).json({ message: 'Domain email tidak ditemukan, gunakan email yang aktif' });
      return;
    }

    // Email harus unik di ketiga tabel akun, karena login mencari ke ketiganya
    const ada = await pool.query(
      `SELECT 1 FROM super_admin WHERE email = $1
       UNION ALL SELECT 1 FROM admin WHERE email = $1
       UNION ALL SELECT 1 FROM users WHERE email = $1
       LIMIT 1`,
      [email]
    );
    if (ada.rows.length > 0) {
      res.status(409).json({ message: 'Email sudah terdaftar' });
      return;
    }

    // Password sementara acak yang tidak diketahui siapa pun: akun belum bisa dipakai login
    // sampai admin menetapkan passwordnya sendiri lewat tautan di email.
    const hashAcak = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), BCRYPT_ROUNDS);

    const actor = actorOf(req);
    const { admin, token } = await withTx(actor, async (c) => {
      const targetBranchId =
        branch_id ??
        (await c.query(`SELECT fn_default_branch_id() AS id`)).rows[0]?.id ??
        null;
      const ins = await c.query(
        `INSERT INTO admin (username, full_name, email, no_whatsapp, password_hash, branch_id)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING ${ADMIN_FIELDS}`,
        [username, full_name, email, no_whatsapp, hashAcak, targetBranchId]
      );
      const baru = ins.rows[0];
      const brRow = baru.branch_id
        ? (await c.query('SELECT nama_cabang FROM branches WHERE branch_id = $1', [baru.branch_id])).rows[0]
        : null;
      const t = await buatTokenReset(c, 'Admin', baru.id, UNDANGAN_MENIT);
      return { admin: { ...baru, nama_cabang: brRow?.nama_cabang ?? null }, token: t };
    });

    // Email dikirim setelah akun tersimpan. Kalau gagal, akun tetap ada dan SuperAdmin diberi tahu.
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    let emailTerkirim = true;
    try {
      await sendInviteEmail(email, full_name, `${frontendUrl}/reset-password?token=${token}&tipe=undangan`);
    } catch (err) {
      emailTerkirim = false;
      console.error('Gagal mengirim email undangan admin:', err);
    }

    res.status(201).json({
      message: emailTerkirim
        ? 'Admin berhasil dibuat, undangan atur password sudah dikirim ke emailnya'
        : 'Admin berhasil dibuat, tetapi email undangan gagal terkirim. Minta admin memakai "lupa password" dengan emailnya',
      email_terkirim: emailTerkirim,
      data: admin,
    });
  } catch (err: any) {
    if (err?.code === '23505') {
      const msg = String(err.constraint).includes('username') ? 'Username sudah dipakai' : 'Email sudah terdaftar';
      res.status(409).json({ message: msg });
      return;
    }
    serverError(res, err);
  }
};

// GET /admins  (SuperAdmin) - daftar admin dengan pagination
export const listAdmins = async (req: Request, res: Response): Promise<void> => {
  const q = listAdminsQuerySchema.safeParse(req.query);
  if (!q.success) {
    res.status(400).json({ message: q.error.issues[0].message });
    return;
  }
  const { page, limit, search, is_active } = q.data;

  const where: string[] = [];
  const params: unknown[] = [];
  if (search) {
    params.push(`%${search.replace(/[\\%_]/g, '\\$&')}%`);
    where.push(`(full_name ILIKE $${params.length} OR email ILIKE $${params.length} OR username ILIKE $${params.length})`);
  }
  if (is_active !== undefined) {
    params.push(is_active === 'true');
    where.push(`is_active = $${params.length}`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  try {
    const total = Number((await pool.query(`SELECT COUNT(*) FROM admin ${whereSql}`, params)).rows[0].count);
    const rows = (
      await pool.query(
        `SELECT a.admin_id AS id, a.username, a.full_name, a.email, a.no_whatsapp,
                a.branch_id, b.nama_cabang, COALESCE(a.is_owner, FALSE) AS is_owner, a.is_active, a.last_login, a.created_at
         FROM admin a
         LEFT JOIN branches b ON b.branch_id = a.branch_id
         ${whereSql.replace(/\b(full_name|email|username|is_active)\b/g, 'a.$1')}
         ORDER BY a.created_at DESC, a.admin_id
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, (page - 1) * limit]
      )
    ).rows;
    res.json({ data: rows, pagination: { page, limit, total, total_pages: Math.ceil(total / limit) } });
  } catch (err) {
    serverError(res, err);
  }
};

// GET /admins/:id  (SuperAdmin)
export const getAdmin = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({
      message: id.error.issues[0].message,
      errors: id.error.issues.map((i) => ({ field: 'id', message: i.message })),
    });
    return;
  }
  try {
    const r = await pool.query(
      `SELECT a.admin_id AS id, a.username, a.full_name, a.email, a.no_whatsapp,
              a.branch_id, b.nama_cabang, COALESCE(a.is_owner, FALSE) AS is_owner, a.is_active, a.last_login, a.created_at
       FROM admin a
       LEFT JOIN branches b ON b.branch_id = a.branch_id
       WHERE a.admin_id = $1`,
      [id.data.id]
    );
    if (r.rows.length === 0) {
      res.status(404).json({ message: 'Admin tidak ditemukan' });
      return;
    }
    res.json({ data: r.rows[0] });
  } catch (err) {
    serverError(res, err);
  }
};

// PATCH /admins/:id/profile  (SuperAdmin) - ubah nama dan nomor WhatsApp
export const updateAdminProfile = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({
      message: id.error.issues[0].message,
      errors: id.error.issues.map((i) => ({ field: 'id', message: i.message })),
    });
    return;
  }
  const body = updateAdminProfileSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({
      message: body.error.issues[0].message,
      errors: body.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    });
    return;
  }

  try {
    // Email harus unik di ketiga tabel akun, kecuali milik admin ini sendiri
    if (body.data.email) {
      const ada = await pool.query(
        `SELECT 1 FROM super_admin WHERE email = $1
         UNION ALL SELECT 1 FROM admin WHERE email = $1 AND admin_id <> $2
         UNION ALL SELECT 1 FROM users WHERE email = $1
         LIMIT 1`,
        [body.data.email, id.data.id]
      );
      if (ada.rows.length > 0) {
        res.status(409).json({ message: 'Email sudah terdaftar' });
        return;
      }
    }

    const admin = await withTx(actorOf(req), async (c) => {
      const r = await c.query(
        `UPDATE admin
         SET full_name = COALESCE($2, full_name),
             no_whatsapp = COALESCE($3, no_whatsapp),
             email = COALESCE($4, email),
             branch_id = COALESCE($5, branch_id)
         WHERE admin_id = $1
         RETURNING ${ADMIN_FIELDS}`,
        [
          id.data.id,
          body.data.full_name ?? null,
          body.data.no_whatsapp ?? null,
          body.data.email ?? null,
          body.data.branch_id ?? null,
        ]
      );
      if (!r.rows[0]) return null;
      const brRow = r.rows[0].branch_id
        ? (await c.query('SELECT nama_cabang FROM branches WHERE branch_id = $1', [r.rows[0].branch_id])).rows[0]
        : null;
      return { ...r.rows[0], nama_cabang: brRow?.nama_cabang ?? null };
    });
    if (!admin) {
      res.status(404).json({ message: 'Admin tidak ditemukan' });
      return;
    }
    res.json({ message: 'Profil admin berhasil diperbarui', data: admin });
  } catch (err: any) {
    if (err?.code === '23505') {
      res.status(409).json({ message: 'Email sudah terdaftar' });
      return;
    }
    serverError(res, err);
  }
};

// PATCH /admins/:id/status  (SuperAdmin) - aktifkan atau nonaktifkan akun admin
export const setAdminStatus = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({
      message: id.error.issues[0].message,
      errors: id.error.issues.map((i) => ({ field: 'id', message: i.message })),
    });
    return;
  }
  const body = setStatusSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({
      message: 'is_active harus true atau false',
      errors: body.error.issues.map((i) => ({ field: 'is_active', message: i.message })),
    });
    return;
  }

  try {
    const check = await pool.query('SELECT COALESCE(is_owner, FALSE) AS is_owner FROM admin WHERE admin_id = $1', [
      id.data.id,
    ]);
    if (check.rows.length === 0) {
      res.status(404).json({ message: 'Admin tidak ditemukan' });
      return;
    }
    if (check.rows[0].is_owner && !body.data.is_active) {
      res.status(403).json({ message: 'Akun paten Owner tidak dapat dinonaktifkan' });
      return;
    }

    const admin = await withTx(actorOf(req), async (c) => {
      const r = await c.query(
        'UPDATE admin SET is_active = $2 WHERE admin_id = $1 RETURNING admin_id AS id, username, full_name, COALESCE(is_owner, FALSE) AS is_owner, is_active',
        [id.data.id, body.data.is_active]
      );
      return r.rows[0];
    });
    res.json({ message: admin.is_active ? 'Akun admin diaktifkan' : 'Akun admin dinonaktifkan', data: admin });
  } catch (err) {
    serverError(res, err);
  }
};

// POST /admins/:id/reset-password  (SuperAdmin) - kirim tautan reset password ke email admin
export const resetAdminPassword = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({
      message: id.error.issues[0].message,
      errors: id.error.issues.map((i) => ({ field: 'id', message: i.message })),
    });
    return;
  }

  try {
    const adminRes = await pool.query<{ admin_id: string; full_name: string; email: string; is_active: boolean }>(
      'SELECT admin_id, full_name, email, is_active FROM admin WHERE admin_id = $1',
      [id.data.id]
    );

    if (adminRes.rows.length === 0) {
      res.status(404).json({ message: 'Admin tidak ditemukan' });
      return;
    }

    const admin = adminRes.rows[0];
    if (!admin.is_active) {
      res.status(400).json({ message: 'Akun admin sedang dinonaktifkan' });
      return;
    }

    const token = await withTx(actorOf(req), async (c) => {
      // Buat token reset password berlaku 60 menit
      const t = await buatTokenReset(c, 'Admin', admin.admin_id, 60);
      // Buka juga kunci akun jika sebelumnya terkunci karena salah password
      await c.query('UPDATE login_attempts SET jumlah_gagal = 0, rentang_terkunci = NULL WHERE email = $1', [
        admin.email,
      ]);
      return t;
    });

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    let emailTerkirim = true;
    try {
      await sendAdminResetEmail(admin.email, admin.full_name, `${frontendUrl}/reset-password?token=${token}`);
    } catch (err) {
      emailTerkirim = false;
      console.error('Gagal mengirim email reset password admin:', err);
    }

    res.json({
      message: emailTerkirim
        ? 'Tautan reset password berhasil dikirim ke email admin'
        : 'Token reset password berhasil dibuat, namun email gagal terkirim. Periksa konfigurasi SMTP.',
      email_terkirim: emailTerkirim,
      data: {
        id: admin.admin_id,
        email: admin.email,
        full_name: admin.full_name,
      },
    });
  } catch (err) {
    serverError(res, err);
  }
};
