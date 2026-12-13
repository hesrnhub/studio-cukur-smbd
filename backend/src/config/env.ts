const isProd = process.env.NODE_ENV === 'production';

// Wajib di semua mode
const ALWAYS = ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_PASSWORD', 'DB_NAME'];

// Tambahan wajib hanya di produksi
const PRODUCTION_ONLY = [
  'TURNSTILE_SECRET_KEY',
  'FRONTEND_URL',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASS',
  'MAIL_FROM',
];

// Kunci uji Cloudflare Turnstile (1x000...AA, 2x000...AA, 3x000...AA) tidak boleh dipakai di produksi
const TURNSTILE_TEST_KEY = /^[123]x0+AA$/;

const get = (k: string): string => (process.env[k] ?? '').trim();

export function validateEnv(): void {
  const problems: string[] = [];

  if (!get('DATABASE_URL')) {
    for (const k of ALWAYS) if (!get(k)) problems.push(`${k} belum diisi (atau isi DATABASE_URL)`);
  }
  if (get('JWT_SECRET').length < 32) problems.push('JWT_SECRET kosong atau kurang dari 32 karakter');

  if (isProd) {
    for (const k of PRODUCTION_ONLY) if (!get(k)) problems.push(`${k} belum diisi (wajib di produksi)`);

    if (TURNSTILE_TEST_KEY.test(get('TURNSTILE_SECRET_KEY'))) {
      problems.push('TURNSTILE_SECRET_KEY masih kunci uji Cloudflare, ganti dengan kunci asli');
    }

    // Alamat frontend: dipakai untuk CORS dan untuk link di email
    const alamat = [get('FRONTEND_URL'), ...get('CORS_ORIGINS').split(',').map((s) => s.trim())].filter(Boolean);
    for (const a of alamat) {
      if (!a.startsWith('https://')) problems.push(`Alamat "${a}" harus diawali https:// di produksi`);
      if (/localhost|127\.0\.0\.1/.test(a)) problems.push(`Alamat "${a}" masih localhost`);
      if (a.endsWith('/')) problems.push(`Alamat "${a}" tidak boleh diakhiri garis miring`);
    }

    if (process.env.ENABLE_DOCS === 'true') {
      console.warn('PERINGATAN: ENABLE_DOCS=true, dokumentasi API terbuka di produksi');
    }
  }

  if (problems.length > 0) {
    console.error('Konfigurasi environment tidak lengkap atau tidak aman:');
    problems.forEach((p) => console.error(` - ${p}`));
    process.exit(1);
  }
}