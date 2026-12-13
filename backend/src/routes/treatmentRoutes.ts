import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import auth, { optionalAuth, requireRole } from '../middleware/auth';
import { listTreatments, createTreatment, updateTreatment } from '../controllers/treatmentController';

const router = Router();

const publicLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Terlalu banyak permintaan, coba lagi sebentar' },
});

/**
 * @openapi
 * /api/v1/treatments:
 *   get:
 *     summary: Lihat layanan dan pricelist (publik)
 *     description: >
 *       Tanpa token hanya layanan aktif yang tampil. Admin dan SuperAdmin juga mendapat field is_active
 *       dan bisa memfilter lewat is_active. perlu_konsultasi bernilai true untuk treatment yang butuh
 *       lebih dari satu blok waktu (hanya bisa dipesankan admin), dan null kalau pengaturan operasional
 *       belum diisi.
 *     tags: [Treatments]
 *     parameters:
 *       - in: query
 *         name: is_active
 *         description: Hanya berlaku untuk Admin dan SuperAdmin, default true
 *         schema: { type: string, enum: ["true", "false", "all"] }
 *     responses:
 *       200:
 *         description: Daftar layanan beserta harga dan durasi
 *       400:
 *         description: Nilai is_active tidak valid
 */
router.get('/', publicLimiter, optionalAuth, listTreatments);

/**
 * @openapi
 * /api/v1/treatments:
 *   post:
 *     summary: Tambah layanan baru (Admin, SuperAdmin)
 *     tags: [Treatments]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nama_treatment, deskripsi, harga, durasi]
 *             properties:
 *               nama_treatment:
 *                 type: string
 *                 example: Potong Rambut
 *               deskripsi:
 *                 type: string
 *                 example: Potong rambut standar
 *               harga:
 *                 type: integer
 *                 description: Rupiah, 1 sampai 1.000.000
 *                 example: 50000
 *               durasi:
 *                 type: integer
 *                 description: Menit, 10 sampai 180
 *                 example: 30
 *     responses:
 *       201:
 *         description: Layanan berhasil ditambahkan
 *       400:
 *         description: Input tidak valid
 *       401:
 *         description: Belum login
 *       403:
 *         description: Bukan Admin atau SuperAdmin
 *       409:
 *         description: Nama treatment sudah dipakai
 */
router.post('/', auth, requireRole('Admin'), createTreatment);

/**
 * @openapi
 * /api/v1/treatments/{id}:
 *   patch:
 *     summary: Edit harga, durasi, atau status layanan (Admin, SuperAdmin)
 *     description: >
 *       Kirim hanya field yang ingin diubah. Menonaktifkan layanan (is_active false) tidak membatalkan
 *       antrean yang sudah ada, hanya menutup pemesanan baru.
 *     tags: [Treatments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               nama_treatment: { type: string }
 *               deskripsi: { type: string }
 *               harga: { type: integer, example: 60000 }
 *               durasi: { type: integer, example: 45 }
 *               is_active: { type: boolean, example: false }
 *     responses:
 *       200:
 *         description: Layanan diperbarui
 *       400:
 *         description: Input tidak valid atau tidak ada field yang diisi
 *       401:
 *         description: Belum login
 *       403:
 *         description: Bukan Admin atau SuperAdmin
 *       404:
 *         description: Treatment tidak ditemukan
 *       409:
 *         description: Nama treatment sudah dipakai
 */
router.patch('/:id', auth, requireRole('Admin'), updateTreatment);

export default router;