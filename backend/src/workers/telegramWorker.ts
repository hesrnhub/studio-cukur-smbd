import 'dotenv/config';
import pool from '../config/db';
import { buatNotifikasiHarian } from './jadwalNotifikasi';

const TOKEN = process.env.TELEGRAM_BOT_TOKEN ?? '';
const INTERVAL_MS = 5000; // cek tabel notifikasi tiap 5 detik
const BATCH_SIZE = 10;    // maksimal pesan yang diproses sekali cek
const MAX_COBA = 5;       // setelah 5 kali gagal, status menjadi 'Gagal'

if (!TOKEN) {
  console.error('[bot] TELEGRAM_BOT_TOKEN belum diisi di .env');
  process.exit(1);
}

interface PendingNotif {
  notif_id: string;
  tujuan: string;
  isi_pesan: string;
}

async function kirimTelegram(chatId: string, teks: string): Promise<string | null> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: teks }),
      signal: AbortSignal.timeout(10000),
    });
    const data = (await res.json()) as { ok: boolean; description?: string };
    return data.ok ? null : data.description ?? `HTTP ${res.status}`;
  } catch (err) {
    return err instanceof Error ? err.message : 'Gagal menghubungi Telegram';
  }
}

async function prosesAntrian(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query<PendingNotif>(
      `SELECT notif_id, tujuan, isi_pesan
       FROM notifikasi
       WHERE status_kirim = 'Belum terkirim' AND jumlah_coba < $1
       LIMIT $2
       FOR UPDATE SKIP LOCKED`,
      [MAX_COBA, BATCH_SIZE]
    );

    for (const n of rows) {
      const error = await kirimTelegram(n.tujuan, n.isi_pesan);

      if (error === null) {
        await client.query(
          `UPDATE notifikasi
           SET status_kirim = 'Terkirim', waktu_kirim = now_wib(),
               jumlah_coba = jumlah_coba + 1, error_terakhir = NULL
           WHERE notif_id = $1`,
          [n.notif_id]
        );
      } else {
        await client.query(
          `UPDATE notifikasi
           SET jumlah_coba = jumlah_coba + 1,
               error_terakhir = LEFT($2, 255),
               status_kirim = CASE WHEN jumlah_coba + 1 >= $3 THEN 'Gagal' ELSE status_kirim END
           WHERE notif_id = $1`,
          [n.notif_id, error, MAX_COBA]
        );
        console.error(`[bot] gagal kirim ${n.notif_id}: ${error}`);
      }
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

let timer: NodeJS.Timeout | undefined;
let berhenti = false;

let terakhirJadwal = 0;

// Pakai setTimeout (bukan setInterval) supaya pengecekan berikutnya baru jalan setelah yang sekarang selesai
async function loop(): Promise<void> {
  // Cek jadwal rekap cukup sekali semenit
  if (Date.now() - terakhirJadwal >= 60000) {
    terakhirJadwal = Date.now();
    try {
      await buatNotifikasiHarian();
    } catch (err) {
      console.error('[bot] gagal membuat notifikasi harian:', err);
    }
  }

  try {
    await prosesAntrian();
  } catch (err) {
    console.error('[bot] gagal memproses notifikasi:', err);
  }
  if (!berhenti) timer = setTimeout(loop, INTERVAL_MS);
}

// Dipanggil saat Ctrl+C atau saat Docker/PM2 menghentikan proses
async function matikan(signal: string): Promise<void> {
  console.log(`[bot] ${signal} diterima, berhenti...`);
  berhenti = true;
  if (timer) clearTimeout(timer);
  await pool.end();
  process.exit(0);
}
process.on('SIGINT', () => void matikan('SIGINT'));
process.on('SIGTERM', () => void matikan('SIGTERM'));

console.log('[bot] worker notifikasi Telegram berjalan');
void loop();