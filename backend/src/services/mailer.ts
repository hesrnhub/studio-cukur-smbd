import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: Number(process.env.SMTP_PORT) === 465,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

export async function sendResetEmail(to: string, resetLink: string): Promise<void> {
  await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to,
    subject: 'Reset password akun Studio Cukur',
    text: `Klik tautan berikut untuk mengatur ulang password (berlaku 30 menit):\n${resetLink}\n\nAbaikan email ini jika kamu tidak memintanya.`,
    html: `<p>Klik tautan berikut untuk mengatur ulang password (berlaku 30 menit):</p><p><a href="${resetLink}">${resetLink}</a></p><p>Abaikan email ini jika kamu tidak memintanya.</p>`,
  });
}

const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function sendInviteEmail(to: string, nama: string, link: string): Promise<void> {
  await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to,
    subject: 'Undangan admin Studio Cukur: atur password akunmu',
    text: `Halo ${nama},\n\nAkun admin Studio Cukur sudah dibuat untukmu. Klik tautan berikut untuk menentukan passwordmu (berlaku 24 jam):\n${link}\n\nSetelah itu kamu bisa login memakai email ini. Abaikan email ini jika kamu tidak merasa diundang.`,
    html: `<p>Halo ${escapeHtml(nama)},</p><p>Akun admin Studio Cukur sudah dibuat untukmu. Klik tautan berikut untuk menentukan passwordmu (berlaku 24 jam):</p><p><a href="${link}">${link}</a></p><p>Setelah itu kamu bisa login memakai email ini. Abaikan email ini jika kamu tidak merasa diundang.</p>`,
  });
}

export async function sendAdminResetEmail(to: string, nama: string, link: string): Promise<void> {
  await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to,
    subject: 'Reset password akun admin Studio Cukur',
    text: `Halo ${nama},\n\nSuperAdmin telah meminta pengaturan ulang password untuk akun admin Anda. Klik tautan berikut untuk mengatur password baru (berlaku 60 menit):\n${link}\n\nAbaikan email ini jika Anda tidak merasa memintanya.`,
    html: `<p>Halo ${escapeHtml(nama)},</p><p>SuperAdmin telah meminta pengaturan ulang password untuk akun admin Anda. Klik tautan berikut untuk mengatur password baru (berlaku 60 menit):</p><p><a href="${link}">${link}</a></p><p>Abaikan email ini jika Anda tidak merasa memintanya.</p>`,
  });
}