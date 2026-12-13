import 'dotenv/config';
import bcrypt from 'bcryptjs';
import pool from '../config/db';

async function main(): Promise<void> {
  const email = (process.env.SUPERADMIN_EMAIL || '').trim().toLowerCase();
  const name = (process.env.SUPERADMIN_NAME || 'Super Admin').trim();
  const password = process.env.SUPERADMIN_PASSWORD || '';

  if (!email.includes('@')) throw new Error('SUPERADMIN_EMAIL belum diisi di .env');
  if (password.length < 8) throw new Error('SUPERADMIN_PASSWORD minimal 8 karakter');

  const exists = await pool.query('SELECT 1 FROM super_admin LIMIT 1');
  if (exists.rows.length > 0) {
    console.log('SuperAdmin sudah ada, seed dibatalkan.');
    return;
  }

  const hash = await bcrypt.hash(password, 12);
  await pool.query(
    'INSERT INTO super_admin (full_name, email, password_hash) VALUES ($1, $2, $3)',
    [name, email, hash]
  );
  console.log(`SuperAdmin dibuat: ${email}`);
}

main()
  .catch((e) => { console.error('Gagal:', e.message); process.exitCode = 1; })
  .finally(() => pool.end());