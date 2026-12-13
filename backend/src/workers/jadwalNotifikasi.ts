import pool from '../config/db';

// Rekap dikirim sekian menit setelah jam tutup (setting_operasional.jam_tutup)
const TUNDA_REKAP_MENIT = 60;

interface Konteks {
  tujuan: string; // chat id Telegram
  kunci: string;  // YYYY-MM-DD, dipakai untuk mencegah pesan dobel
  tampil: string; // DD-MM-YYYY, untuk isi pesan
}

const rupiah = (n: number): string => `Rp${n.toLocaleString('id-ID')}`;
const angka = (v: unknown): number => Number(v ?? 0);

// Hasilnya ada kalau: hari ini hari operasional, bukan tanggal tutup, dan jam sudah lewat jam tutup + tunda
async function konteks(tundaMenit: number): Promise<Konteks | null> {
  const r = await pool.query<Konteks>(
    `SELECT s.telegram_chat_id AS tujuan,
            to_char(now_wib()::date, 'YYYY-MM-DD') AS kunci,
            to_char(now_wib()::date, 'DD-MM-YYYY') AS tampil
     FROM setting_operasional s
     WHERE s.setting_id = 1
       AND EXTRACT(ISODOW FROM now_wib())::int::text
           = ANY (string_to_array(replace(s.hari_operasional, ' ', ''), ','))
       AND NOT EXISTS (SELECT 1 FROM tanggal_tutup t WHERE t.tanggal = now_wib()::date)
       AND now_wib() >= now_wib()::date + s.jam_tutup + make_interval(mins => $1)`,
    [tundaMenit]
  );
  return r.rows[0] ?? null;
}

// Rekap jumlah antrean dan pendapatan hari ini untuk owner
async function buatRekapHarian(): Promise<void> {
  const k = await konteks(TUNDA_REKAP_MENIT);
  if (!k) return;

  // Penanda sudah dibuat: kalau baris dengan jenis ini sudah ada, jangan buat lagi
  const jenis = `RekapHarian ${k.kunci}`;
  const sudah = await pool.query('SELECT 1 FROM notifikasi WHERE jenis = $1 LIMIT 1', [jenis]);
  if ((sudah.rowCount ?? 0) > 0) return;

  const r = await pool.query(
    `SELECT total_visitors, total_batal, total_revenue
     FROM v_daily_recap
     WHERE tanggal = $1::date`,
    [k.kunci]
  );
  const d = r.rows[0]; // kosong kalau hari ini tidak ada antrean, semua angka jadi 0

  const pesan = [
    `Rekap harian ${k.tampil}`,
    `Layanan selesai: ${angka(d?.total_visitors)}, batal: ${angka(d?.total_batal)}`,
    `Total pendapatan: ${rupiah(angka(d?.total_revenue))}`,
  ].join('\n');

  await pool.query('INSERT INTO notifikasi (jenis, tujuan, isi_pesan) VALUES ($1, $2, $3)', [
    jenis,
    k.tujuan,
    pesan,
  ]);
}

// Dipanggil berkala oleh telegramWorker
export async function buatNotifikasiHarian(): Promise<void> {
  await buatRekapHarian();
}