import { Request, Response, NextFunction } from 'express';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function originGuard(allowedOrigins: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!UNSAFE_METHODS.has(req.method)) return next();

    const origin = req.headers.origin;
    if (!origin) return next(); // bukan dari browser

    const sameOrigin = origin === `${req.protocol}://${req.get('host')}`; // contoh: Swagger di server yang sama
    if (sameOrigin || allowedOrigins.includes(origin)) return next();

    res.status(403).json({ message: 'Asal permintaan tidak diizinkan' });
  };
}