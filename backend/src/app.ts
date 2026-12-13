import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import queueRoutes from './routes/queueRoutes';
import swaggerUi from 'swagger-ui-express';
import swaggerSpec from './config/swagger';
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import adminRoutes from './routes/adminRoutes';
import treatmentRoutes from './routes/treatmentRoutes';
import inventoryRoutes from './routes/inventoryRoutes';
import productRoutes from './routes/productRoutes';
import branchRoutes from './routes/branchRoutes';
import barberRoutes from './routes/barberRoutes';
import supplierRoutes from './routes/supplierRoutes';
import resellerRoutes from './routes/resellerRoutes';
import reviewRoutes from './routes/reviewRoutes';
import cookieParser from 'cookie-parser';
import { originGuard } from './middleware/csrf';
import rateLimit from 'express-rate-limit';
import pool, { ensureCompatibilitySchema } from './config/db';
import { validateEnv } from './config/env';

const isProd = process.env.NODE_ENV === 'production';

// Periksa semua pengaturan environment saat startup (server berhenti kalau ada yang kurang atau tidak aman)
validateEnv();

const app = express();

// Di belakang Cloudflare Tunnel hanya ada 1 proxy. Tanpa ini req.ip berisi IP tunnel, bukan IP pengunjung,
// sehingga pembatas request, IP di audit log, dan verifikasi Turnstile menjadi salah.
app.set('trust proxy', 1);

// Header keamanan standar dan menyembunyikan X-Powered-By.
// CSP dimatikan saat development supaya Swagger UI lokal tidak rusak.
app.use(helmet({ contentSecurityPolicy: isProd ? undefined : false }));

// Hanya frontend-mu yang boleh memanggil API dari browser (pisahkan dengan koma kalau lebih dari satu)
const allowedOrigins = (process.env.CORS_ORIGINS || process.env.FRONTEND_URL || 'https://ronaldalvariano.my.id')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  })
);

app.use(express.json({ limit: '10kb' }));

app.use(cookieParser());
app.use(originGuard(allowedOrigins));
app.use('/api/v1/auth', authRoutes);

let shuttingDown = false; // menjadi true saat server mulai berhenti

// Cek hidup: proses berjalan (tidak menyentuh database)
app.get('/healthz', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

// Cek siap: database bisa dihubungi dan server tidak sedang berhenti
const readyLimiter = rateLimit({ windowMs: 60000, limit: 60, standardHeaders: true, legacyHeaders: false });
app.get('/readyz', readyLimiter, async (_req: Request, res: Response) => {
  if (shuttingDown) {
    res.status(503).json({ status: 'shutting_down' });
    return;
  }
  let timer: NodeJS.Timeout | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('timeout')), 2000);
    });
    await Promise.race([pool.query('SELECT 1'), timeout]);
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'database_unavailable' });
  } finally {
    clearTimeout(timer);
  }
});

app.use('/api/v1/queues', queueRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/admins', adminRoutes);
app.use('/api/v1/treatments', treatmentRoutes);
app.use('/api/v1/inventaris', inventoryRoutes);
app.use('/api/v1/products', productRoutes);
app.use('/api/v1/branches', branchRoutes);
app.use('/api/v1/barbers', barberRoutes);
app.use('/api/v1/suppliers', supplierRoutes);
app.use('/api/v1/resellers', resellerRoutes);
app.use('/api/v1/reviews', reviewRoutes);

// Dokumentasi API tidak ditampilkan di produksi (set ENABLE_DOCS=true kalau memang diperlukan)
if (!isProd || process.env.ENABLE_DOCS === 'true') {
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
}

// Alamat yang tidak dikenal
app.use((_req: Request, res: Response) => {
  res.status(404).json({ message: 'Endpoint tidak ditemukan' });
});

// Penanganan error terakhir: jangan pernah mengirim detail internal atau stack trace ke klien
app.use((err: any, _req: Request, res: Response, _next: NextFunction): void => {
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ message: 'Format JSON tidak valid' });
    return;
  }
  if (err?.type === 'entity.too.large') {
    res.status(413).json({ message: 'Data yang dikirim terlalu besar' });
    return;
  }
  console.error(err);
  res.status(500).json({ message: 'Terjadi kesalahan server' });
});

const PORT = Number(process.env.PORT) || 3000;
let server: ReturnType<typeof app.listen>;

async function start(): Promise<void> {
  await ensureCompatibilitySchema();
  server = app.listen(PORT, () =>
    console.log(`Server jalan di port ${PORT} (${isProd ? 'production' : 'development'})`)
  );
}

async function shutdown(alasan: string, exitCode = 0): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${alasan}: server berhenti menerima koneksi baru...`);

  // Kalau ada permintaan yang menggantung, paksa berhenti setelah 10 detik
  setTimeout(() => {
    console.error('Penutupan paksa: masih ada koneksi yang belum selesai');
    process.exit(1);
  }, 10000).unref();

  if (!server) {
    await pool.end();
    process.exit(exitCode);
    return;
  }
  server.close(async () => {
    try {
      await pool.end();
    } catch (err) {
      console.error('Gagal menutup koneksi database:', err);
    }
    console.log('Server berhenti dengan rapi');
    process.exit(exitCode);
  });
  server.closeIdleConnections(); // putuskan koneksi keep-alive yang sedang menganggur
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
// Kesalahan tak tertangani: catat, berhenti dengan rapi, keluar dengan kode 1 supaya Docker bisa menjalankannya ulang
process.on('unhandledRejection', (reason) => {
  console.error('unhandledRejection:', reason);
  void shutdown('unhandledRejection', 1);
});
process.on('uncaughtException', (err) => {
  console.error('uncaughtException:', err);
  void shutdown('uncaughtException', 1);
});

void start().catch((err) => {
  console.error('Gagal menyiapkan database/backend:', err);
  void shutdown('Startup gagal', 1);
});