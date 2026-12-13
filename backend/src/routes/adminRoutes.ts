import { Router } from 'express';
import auth, { requireAdminManager } from '../middleware/auth';
import {
  createAdmin,
  listAdmins,
  getAdmin,
  updateAdminProfile,
  setAdminStatus,
  resetAdminPassword,
} from '../controllers/adminController';

const router = Router();

// Endpoint pengelolaan akun admin: SuperAdmin (Developer) dan Owner (Admin paten)
router.use(auth, requireAdminManager());

/**
 * @openapi
 * /api/v1/admins:
 *   post:
 *     summary: Daftarkan admin baru dan kirim undangan atur password (SuperAdmin)
 *     description: >
 *       Akun dibuat dengan password acak, lalu tautan untuk menentukan password dikirim ke email admin
 *       (berlaku 48 jam). Admin memakai halaman reset-password yang sama dengan lupa password.
 *     tags: [Admins]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [username, full_name, email, no_whatsapp]
 *             properties:
 *               username:
 *                 type: string
 *                 example: budi.admin
 *               full_name:
 *                 type: string
 *                 example: Budi Santoso
 *               email:
 *                 type: string
 *                 example: budi@contoh.com
 *               no_whatsapp:
 *                 type: string
 *                 example: "081234567890"
 *     responses:
 *       201:
 *         description: Admin dibuat (cek email_terkirim untuk status pengiriman undangan)
 *       400:
 *         description: Input tidak valid
 *       403:
 *         description: Bukan SuperAdmin
 *       409:
 *         description: Email atau username sudah dipakai
 */
router.post('/', createAdmin);

/**
 * @openapi
 * /api/v1/admins:
 *   get:
 *     summary: Daftar admin dengan pagination (SuperAdmin)
 *     tags: [Admins]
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
 *         description: Cari berdasarkan nama, email, atau username
 *         schema: { type: string }
 *       - in: query
 *         name: is_active
 *         schema: { type: string, enum: ["true", "false"] }
 *     responses:
 *       200:
 *         description: Daftar admin beserta pagination
 *       401:
 *         description: Belum login atau token tidak valid/kedaluwarsa
 *       403:
 *         description: Akses ditolak (Bukan SuperAdmin)
 */
router.get('/', listAdmins);

/**
 * @openapi
 * /api/v1/admins/{id}:
 *   get:
 *     summary: Detail admin berdasarkan ID (SuperAdmin)
 *     tags: [Admins]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Detail admin
 *       401:
 *         description: Belum login atau token tidak valid/kedaluwarsa
 *       403:
 *         description: Akses ditolak (Bukan SuperAdmin)
 *       404:
 *         description: Admin tidak ditemukan
 */
router.get('/:id', getAdmin);

/**
 * @openapi
 * /api/v1/admins/{id}/profile:
 *   patch:
 *     summary: Ubah nama dan nomor WhatsApp admin (SuperAdmin)
 *     description: Email dan username tidak bisa diubah. Untuk email yang berbeda, buat akun admin baru.
 *     tags: [Admins]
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
 *               full_name: { type: string, example: Admin Satu Baru }
 *               no_whatsapp: { type: string, example: "081234567891" }
 *     responses:
 *       200:
 *         description: Profil diperbarui
 *       400:
 *         description: Input tidak valid
 *       401:
 *         description: Belum login atau token tidak valid/kedaluwarsa
 *       403:
 *         description: Akses ditolak (Bukan SuperAdmin)
 *       404:
 *         description: Admin tidak ditemukan
 */
router.patch('/:id/profile', updateAdminProfile);

/**
 * @openapi
 * /api/v1/admins/{id}/status:
 *   patch:
 *     summary: Aktifkan atau nonaktifkan akun admin (SuperAdmin)
 *     description: Admin nonaktif langsung tidak bisa login dan tokennya ditolak. Akun tidak dihapus agar riwayat tetap utuh.
 *     tags: [Admins]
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
 *               is_active: { type: boolean, example: false }
 *     responses:
 *       200:
 *         description: Status akun diubah
 *       400:
 *         description: Input tidak valid
 *       401:
 *         description: Belum login atau token tidak valid/kedaluwarsa
 *       403:
 *         description: Akses ditolak (Bukan SuperAdmin)
 *       404:
 *         description: Admin tidak ditemukan
 */
router.patch('/:id/status', setAdminStatus);

/**
 * @openapi
 * /api/v1/admins/{id}/reset-password:
 *   post:
 *     summary: Kirim tautan reset password ke email admin (SuperAdmin)
 *     description: >
 *       SuperAdmin memicu reset password untuk admin. Tautan untuk mengatur ulang password akan
 *       dikirimkan langsung ke email admin yang bersangkutan (berlaku 60 menit).
 *       Kunci akun karena salah password juga otomatis dibuka.
 *     tags: [Admins]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Tautan reset password berhasil dikirim ke email admin
 *       400:
 *         description: Akun admin sedang dinonaktifkan atau ID tidak valid
 *       401:
 *         description: Belum login atau token tidak valid/kedaluwarsa
 *       403:
 *         description: Akses ditolak (Bukan SuperAdmin)
 *       404:
 *         description: Admin tidak ditemukan
 */
router.post('/:id/reset-password', resetAdminPassword);

export default router;