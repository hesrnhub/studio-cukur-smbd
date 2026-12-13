import { z } from 'zod';
import { normalizePhone } from './authSchema';

export const idParamSchema = z.object({ id: z.string().uuid('ID user tidak valid') });

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'page minimal 1').default(1),
  limit: z.coerce.number().int().min(1, 'limit minimal 1').max(100, 'limit maksimal 100').default(10),
  search: z.string().trim().max(100).optional(),
  is_active: z.enum(['true', 'false']).optional(),
});

export const updateProfileSchema = z
  .object({
    full_name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(100, 'Nama maksimal 100 karakter').optional(),
    no_whatsapp: z
      .string()
      .transform(normalizePhone)
      .refine((v) => /^628\d{8,12}$/.test(v), 'Nomor WhatsApp tidak valid (contoh: 081234567890)')
      .optional(),
  })
  .refine((d) => d.full_name !== undefined || d.no_whatsapp !== undefined, {
    message: 'Isi minimal salah satu: full_name atau no_whatsapp',
  });

  export const setStatusSchema = z.object({ is_active: z.boolean() });

  export const deleteAccountSchema = z.object({
  password: z.string('Password wajib diisi').min(1, 'Password wajib diisi'),
});

export const transactionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'page minimal 1').default(1),
  limit: z.coerce.number().int().min(1, 'limit minimal 1').max(50, 'limit maksimal 50').default(10),
  jenis: z.enum(['semua', 'layanan', 'produk'], 'jenis harus semua, layanan, atau produk').default('semua'),
  status: z
    .enum(['Menunggu', 'Dipanggil', 'Dilayani', 'Selesai', 'Batal', 'pending', 'selesai', 'dibatalkan'], 'status tidak valid')
    .optional(),
}); 