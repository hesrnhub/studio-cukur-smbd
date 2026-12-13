import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import pool from '../config/db';
import { SESSION_COOKIE } from '../config/cookie';

export type Role = 'User' | 'Admin' | 'SuperAdmin';

export interface AuthUser {
  id: string; // UUID
  email: string;
  role: Role;
  isOwner: boolean;
}

// Isi token: data akun ditambah iat (waktu terbit, detik) yang dibuat otomatis oleh jsonwebtoken
type TokenPayload = Partial<AuthUser> & { iat?: number };

// Menambahkan properti `user` ke tipe Request milik Express
declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

// Akun harus masih ada dan aktif, DAN token harus terbit setelah password terakhir diganti.
// Dengan begitu token lama otomatis tidak berlaku setelah password diubah atau direset.
// Toleransi 1 detik karena kolom password_changed_at dibulatkan ke detik.
// $1 = id akun, $2 = iat token
const ACTIVE_SQL: Record<Role, string> = {
  SuperAdmin: `SELECT FALSE AS is_owner FROM super_admin WHERE super_admin_id = $1 AND is_active
               AND (password_changed_at AT TIME ZONE 'Asia/Jakarta') <= to_timestamp($2::double precision) + interval '1 second'`,
  Admin: `SELECT COALESCE(is_owner, FALSE) AS is_owner FROM admin WHERE admin_id = $1 AND is_active
          AND (password_changed_at AT TIME ZONE 'Asia/Jakarta') <= to_timestamp($2::double precision) + interval '1 second'`,
  User: `SELECT FALSE AS is_owner FROM users WHERE user_id = $1 AND is_active
         AND (password_changed_at AT TIME ZONE 'Asia/Jakarta') <= to_timestamp($2::double precision) + interval '1 second'`,
};

export default async function auth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token: string | null = req.cookies?.[SESSION_COOKIE] ?? null;

  if (!token) {
    res.status(401).json({ message: 'Silakan login terlebih dahulu' });
    return;
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    res.status(500).json({ message: 'Konfigurasi server belum lengkap' });
    return;
  }

  let payload: TokenPayload;
  try {
    payload = jwt.verify(token, secret, { algorithms: ['HS256'] }) as TokenPayload;
  } catch {
    res.status(401).json({ message: 'Token tidak valid atau kedaluwarsa' });
    return;
  }

  const sql = payload.role ? ACTIVE_SQL[payload.role] : undefined;
  if (!payload.id || !payload.email || !payload.role || !payload.iat || !sql) {
    res.status(401).json({ message: 'Token tidak valid' });
    return;
  }

  let isOwner = false;
  try {
    const r = await pool.query(sql, [payload.id, payload.iat]);
    if (r.rows.length === 0) {
      res.status(401).json({ message: 'Akun tidak ditemukan, nonaktif, atau sesi sudah berakhir. Silakan login ulang' });
      return;
    }
    isOwner = Boolean(r.rows[0]?.is_owner);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
    return;
  }

  req.user = { id: payload.id, email: payload.email, role: payload.role, isOwner };
  next();
}

// Dipasang SETELAH auth. Contoh: router.post('/', auth, requireRole('User'), handler)
export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ message: 'Akses ditolak' });
      return;
    }
    next();
  };
}

// Khusus akun paten Owner (Admin dengan is_owner = TRUE)
export function requireOwner() {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || req.user.role !== 'Admin' || !req.user.isOwner) {
      res.status(403).json({ message: 'Akses khusus Owner' });
      return;
    }
    next();
  };
}

// SuperAdmin (Developer) atau Owner (Admin paten) untuk pengelolaan akun admin/staff
export function requireAdminManager() {
  return (req: Request, res: Response, next: NextFunction): void => {
    const isSuperAdmin = req.user?.role === 'SuperAdmin';
    const isOwner = req.user?.role === 'Admin' && req.user?.isOwner;
    if (!isSuperAdmin && !isOwner) {
      res.status(403).json({ message: 'Akses ditolak' });
      return;
    }
    next();
  };
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization || '';
  const bearerToken = header.startsWith('Bearer ') ? header.slice(7) : null;
  const token: string | null = req.cookies?.[SESSION_COOKIE] ?? bearerToken;
  const secret = process.env.JWT_SECRET;

  if (token && secret) {
    try {
      const p = jwt.verify(token, secret, { algorithms: ['HS256'] }) as TokenPayload;
      const sql = p.role ? ACTIVE_SQL[p.role] : undefined;
      if (p.id && p.email && p.role && p.iat && sql) {
        const r = await pool.query(sql, [p.id, p.iat]);
        if (r.rows.length > 0) {
          req.user = { id: p.id, email: p.email, role: p.role, isOwner: Boolean(r.rows[0]?.is_owner) };
        }
      }
    } catch {
      // token tidak valid atau database bermasalah: lanjut sebagai pengunjung
    }
  }
  next();
}