import { z } from 'zod';

// 0812..., 812..., +62812..., 62812... -> 62812...
export function normalizePhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return '62' + digits.slice(1);
  if (digits.startsWith('8')) return '62' + digits;
  return digits;
}

export const registerSchema = z
  .object({
    full_name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(100, 'Nama maksimal 100 karakter'),
    email: z.string().trim().toLowerCase().max(100, 'Email maksimal 100 karakter').email('Format email tidak valid'),
    no_whatsapp: z
      .string()
      .transform(normalizePhone)
      .refine((v) => /^628\d{8,12}$/.test(v), 'Nomor WhatsApp tidak valid (contoh: 081234567890)'),
    password: z
      .string()
      .min(8, 'Password minimal 8 karakter')
      .max(72, 'Password maksimal 72 karakter')
      .regex(/[A-Za-z]/, 'Password harus mengandung huruf')
      .regex(/\d/, 'Password harus mengandung angka'),
    confirmPassword: z.string(),
    turnstileToken: z.string().min(1, 'Verifikasi captcha wajib'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Konfirmasi password tidak sama',
    path: ['confirmPassword'],
  });

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Email wajib diisi').max(100, 'Email maksimal 100 karakter').email('Format email tidak valid'),
  password: z.string().min(8, 'Password minimal 8 karakter').max(128, 'Password terlalu panjang'),
  remember_me: z.boolean().default(false),
  turnstileToken: z.string().min(1, 'Verifikasi captcha wajib'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Email tidak valid').max(100, 'Email tidak valid').email('Email tidak valid'),
  turnstileToken: z.string().min(1, 'Verifikasi captcha wajib'),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().regex(/^[a-f0-9]{64}$/i, 'Tautan reset tidak valid atau sudah kedaluwarsa'),
    password: z
      .string()
      .min(8, 'Password minimal 8 karakter')
      .max(72, 'Password maksimal 72 karakter')
      .regex(/[A-Za-z]/, 'Password harus mengandung huruf')
      .regex(/\d/, 'Password harus mengandung angka'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Konfirmasi password tidak sama',
    path: ['confirmPassword'],
  });