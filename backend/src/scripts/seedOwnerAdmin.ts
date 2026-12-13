import 'dotenv/config';
import bcrypt from 'bcryptjs';
import pool from '../config/db';
import { normalizePhone } from '../validators/authSchema';

async function main(): Promise<void> {
  const username = (process.env.ADMIN_USERNAME || 'owner_fahmi').trim().toLowerCase();
  const fullName = (process.env.ADMIN_NAME || 'Fahmi').trim();
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const whatsappRaw = (process.env.ADMIN_WHATSAPP || '081548340065').trim();
  const noWhatsapp = normalizePhone(whatsappRaw);
  const password = process.env.ADMIN_PASSWORD || '';

  if (!email.includes('@')) throw new Error('ADMIN_EMAIL belum diisi di .env');
  if (password.length < 8) throw new Error('ADMIN_PASSWORD minimal 8 karakter di .env');

  await pool.query(`
    ALTER TABLE admin ADD COLUMN IF NOT EXISTS is_owner BOOLEAN NOT NULL DEFAULT FALSE;
    CREATE UNIQUE INDEX IF NOT EXISTS uq_admin_single_owner ON admin (is_owner) WHERE is_owner = TRUE;
  `);

  const hash = await bcrypt.hash(password, 12);
  let defaultBranch: string | null = null;
  await pool.query(`
    ALTER TABLE admin ADD COLUMN IF NOT EXISTS branch_id UUID;
  `);
  try {
    const branch = await pool.query('SELECT fn_default_branch_id() AS id');
    defaultBranch = branch.rows[0]?.id ?? null;
  } catch {
    defaultBranch = null;
  }

  const existing = await pool.query(
    'SELECT admin_id FROM admin WHERE is_owner = TRUE OR email = $1 OR username = $2 LIMIT 1',
    [email, username]
  );

  if (existing.rows.length > 0) {
    await pool.query(
      `UPDATE admin
       SET username = $2,
           full_name = $3,
           email = $4,
           no_whatsapp = $5,
           password_hash = $6,
           is_owner = TRUE,
           is_active = TRUE,
           branch_id = COALESCE(branch_id, $7)
       WHERE admin_id = $1`,
      [existing.rows[0].admin_id, username, fullName, email, noWhatsapp, hash, defaultBranch]
    );
    console.log(`Owner Admin paten diperbarui: ${email} (@${username})`);
  } else {
    await pool.query(
      `INSERT INTO admin (username, full_name, email, no_whatsapp, password_hash, branch_id, is_owner, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE, TRUE)`,
      [username, fullName, email, noWhatsapp, hash, defaultBranch]
    );
    console.log(`Owner Admin paten dibuat: ${email} (@${username})`);
  }
}

main()
  .catch((e) => {
    console.error('Gagal:', e.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

