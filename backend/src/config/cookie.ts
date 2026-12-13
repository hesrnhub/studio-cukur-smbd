import { CookieOptions, Response } from 'express';

export const SESSION_COOKIE = 'studio_cukur_session';

const isProd = process.env.NODE_ENV === 'production';
const sameSite = (process.env.COOKIE_SAMESITE || 'strict') as 'strict' | 'lax' | 'none';

const baseOptions: CookieOptions = {
  httpOnly: true,                        // tidak bisa dibaca JavaScript
  secure: isProd || sameSite === 'none', // hanya lewat HTTPS di produksi
  sameSite,                              // cookie tidak ikut terkirim dari situs lain
  path: '/',
};

// maxAgeMs kosong = cookie sesi (hilang saat browser ditutup)
export function setSessionCookie(res: Response, token: string, maxAgeMs?: number): void {
  res.cookie(SESSION_COOKIE, token, maxAgeMs ? { ...baseOptions, maxAge: maxAgeMs } : baseOptions);
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE, baseOptions);
}