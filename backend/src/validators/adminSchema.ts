import { z } from 'zod';
import { normalizePhone } from './authSchema';

const passwordField = z
  .string()
  .min(8, 'Password minimal 8 karakter')
  .max(72, 'Password maksimal 72 karakter')
  .regex(/[A-Za-z]/, 'Password harus mengandung huruf')
  .regex(/\d/, 'Password harus mengandung angka');

const phoneField = z
  .string()
  .transform(normalizePhone)
  .refine((v) => /^628\d{8,12}$/.test(v), 'Nomor WhatsApp tidak valid (contoh: 081234567890)');

const nameField = z.string().trim().min(2, 'Nama minimal 2 karakter').max(100, 'Nama maksimal 100 karakter');

// Schema untuk createAdmin (tanpa password — password acak dibuat di server,
// admin menetapkan passwordnya sendiri lewat tautan undangan di email)
export const createAdminSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Username minimal 3 karakter')
    .max(50, 'Username maksimal 50 karakter')
    .regex(/^[a-z0-9_.]+$/, 'Username hanya boleh huruf, angka, titik, dan underscore'),
  full_name: nameField,
  email: z.string().trim().toLowerCase().max(100, 'Email maksimal 100 karakter').email('Format email tidak valid'),
  no_whatsapp: phoneField,
  branch_id: z.string().uuid('ID cabang tidak valid').optional(),
});

export const idParamSchema = z.object({ id: z.string().uuid('ID admin tidak valid') });

export const listAdminsQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'page minimal 1').default(1),
  limit: z.coerce.number().int().min(1, 'limit minimal 1').max(100, 'limit maksimal 100').default(10),
  search: z.string().trim().max(100).optional(),
  is_active: z.enum(['true', 'false']).optional(),
});

export const updateAdminProfileSchema = z
  .object({
    full_name: nameField.optional(),
    email: z.string().trim().toLowerCase().max(100, 'Email maksimal 100 karakter').email('Format email tidak valid').optional(),
    no_whatsapp: phoneField.optional(),
    branch_id: z.string().uuid('ID cabang tidak valid').optional(),
  })
  .refine((d) => d.full_name !== undefined || d.email !== undefined || d.no_whatsapp !== undefined || d.branch_id !== undefined, {
    message: 'Isi minimal salah satu: full_name, email, no_whatsapp, atau branch_id',
  });

export const setStatusSchema = z.object({ is_active: z.boolean() });
export const adminPasswordSchema = z.object({ password: passwordField });