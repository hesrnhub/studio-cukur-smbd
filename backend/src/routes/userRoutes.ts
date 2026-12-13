import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import auth, { requireRole } from '../middleware/auth';
import { listUsers, getUser, updateProfile, setUserStatus, deleteAccount, getTransactions } from '../controllers/userController';

const router = Router();

router.use(auth);

// Batasi percobaan konfirmasi password, dihitung per akun (bukan per IP)
const deleteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user!.id,
  message: { message: 'Terlalu banyak percobaan, coba lagi 15 menit lagi' },
});

/**
 * @openapi
 * /api/v1/users:
 *   get:
 *     summary: List user dengan pagination (Admin, SuperAdmin)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 10, maximum: 100 }
 *       - in: query
 *         name: search
 *         description: Cari berdasarkan nama atau email
 *         schema: { type: string }
 *       - in: query
 *         name: is_active
 *         schema: { type: string, enum: ["true", "false"] }
 *     responses:
 *       200:
 *         description: Daftar user beserta pagination
 *       401:
 *         description: Belum login
 *       403:
 *         description: Bukan Admin atau SuperAdmin
 */
router.get('/', requireRole('Admin', 'SuperAdmin'), listUsers);

/**
 * @openapi
 * /api/v1/users/{id}:
 *   get:
 *     summary: Detail user berdasarkan ID
 *     description: Customer hanya boleh melihat dirinya sendiri.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Detail user
 *       403:
 *         description: Customer mengakses user lain
 *       404:
 *         description: User tidak ditemukan
 */
router.get('/:id', requireRole('User', 'Admin', 'SuperAdmin'), getUser);

/**
 * @openapi
 * /api/v1/users/{id}/profile:
 *   patch:
 *     summary: Update profil user (nama dan nomor WhatsApp)
 *     description: Customer hanya boleh mengubah dirinya sendiri. Admin tidak diizinkan.
 *     tags: [Users]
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
 *               full_name:
 *                 type: string
 *                 example: Budi Santoso
 *               no_whatsapp:
 *                 type: string
 *                 example: "081234567890"
 *     responses:
 *       200:
 *         description: Profil diperbarui
 *       400:
 *         description: Input tidak valid
 *       403:
 *         description: Tidak boleh mengubah profil ini
 *       404:
 *         description: User tidak ditemukan
 *       409:
 *         description: Nomor WhatsApp sudah terdaftar
 */
router.patch('/:id/profile', requireRole('User', 'SuperAdmin'), updateProfile);

/**
 * @openapi
 * /api/v1/users/{id}/transactions:
 *   get:
 *     summary: Riwayat transaksi layanan sendiri (Customer)
 *     description: >
 *       Hanya bisa diakses oleh pemilik akun. Diurutkan dari yang terbaru. Nominal adalah harga transaksi,
 *       tidak peduli statusnya (Batal tetap menampilkan harganya).
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *       - in: query
 *         name: jenis
 *         schema: { type: string, enum: [semua, layanan], default: semua }
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [Menunggu, Dipanggil, Dilayani, Selesai, Batal] }
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 10, maximum: 50 }
 *     responses:
 *       200:
 *         description: Riwayat transaksi beserta paginasi
 *       400:
 *         description: Parameter tidak valid
 *       401:
 *         description: Belum login
 *       403:
 *         description: Bukan akun sendiri atau bukan customer
 */
router.get('/:id/transactions', requireRole('User'), getTransactions);

/**
 * @openapi
 * /api/v1/users/{id}/status:
 *   patch:
 *     summary: Aktifkan atau nonaktifkan akun customer (SuperAdmin)
 *     description: Saat dinonaktifkan, antrean customer yang masih Menunggu atau Dipanggil ikut dibatalkan.
 *     tags: [Users]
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
 *             required: [is_active]
 *             properties:
 *               is_active:
 *                 type: boolean
 *                 example: false
 *     responses:
 *       200:
 *         description: Status akun diubah
 *       400:
 *         description: Input tidak valid
 *       403:
 *         description: Bukan SuperAdmin
 *       404:
 *         description: User tidak ditemukan
 */
router.patch('/:id/status', requireRole('SuperAdmin'), setUserStatus);

/**
 * @openapi
 * /api/v1/users/{id}:
 *   delete:
 *     summary: Hapus akun sendiri (Customer)
 *     description: >
 *       Akun dinonaktifkan dan datanya dianonimkan, riwayat antrean dan transaksi tetap tersimpan.
 *       Antrean Menunggu atau Dipanggil ikut dibatalkan. Ditolak (409)
 *       kalau ada antrean yang sedang Dilayani. Wajib mengirim password sebagai konfirmasi.
 *     tags: [Users]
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
 *             required: [password]
 *             properties:
 *               password:
 *                 type: string
 *                 example: rahasia123
 *     responses:
 *       200:
 *         description: Akun berhasil dihapus
 *       400:
 *         description: Input tidak valid
 *       403:
 *         description: Bukan akun sendiri, bukan customer, atau password salah
 *       404:
 *         description: User tidak ditemukan
 *       409:
 *         description: Antrean sedang dilayani
 *       429:
 *         description: Terlalu banyak percobaan
 */
router.delete('/:id', requireRole('User'), deleteLimiter, deleteAccount);

export default router;