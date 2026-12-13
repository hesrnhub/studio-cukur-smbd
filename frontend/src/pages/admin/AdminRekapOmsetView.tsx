import { useState, useEffect, useCallback, useMemo } from 'react';
import api from '../../services/api';
import { tanggalHariIni } from '../../lib/jam';
import { downloadCsv } from '../../lib/csv';
import OmsetTrendChart, {
  type OmsetChartPoint,
  type ChartMetric,
  type ChartPeriod,
} from '../../components/OmsetTrendChart';

interface RecapItem {
  id: string;
  nomor: string;
  tanggal: string;
  nama: string;
  treatment: string;
  jam_mulai: string;
  jam_selesai: string;
  harga: number;
  status: string;
}

const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatShortDate(yyyyMmDd: string): string {
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  if (!y || !m || !d) return yyyyMmDd;
  return `${String(d).padStart(2, '0')} ${BULAN_PENDEK[m - 1] || ''}`;
}

function buildDateRange(endDateStr: string, days: number): string[] {
  const [y, m, d] = endDateStr.split('-').map(Number);
  const end = new Date(Date.UTC(y, m - 1, d));
  const out: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const dt = new Date(end.getTime() - i * 86400000);
    out.push(dt.toISOString().slice(0, 10));
  }
  return out;
}

export default function AdminRekapOmsetView() {
  const todayStr = useMemo(() => tanggalHariIni(), []);
  const [tanggal, setTanggal] = useState(todayStr);
  const [period, setPeriod] = useState<ChartPeriod>(1);
  const [metric, setMetric] = useState<ChartMetric>('omset');
  const [searchQuery, setSearchQuery] = useState('');

  const [transactions, setTransactions] = useState<RecapItem[]>([]);
  const [branches, setBranches] = useState<Array<{ id: string; nama_cabang: string }>>([]);
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [jamBuka, setJamBuka] = useState('08:00');
  const [jamTutup, setJamTutup] = useState('12:30');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/branches', { params: { all: 'true' } })
      .then((res) => setBranches(Array.isArray(res.data?.data) ? res.data.data : []))
      .catch(() => setBranches([]));
  }, []);

  const fetchRekap = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/queues/recap', {
        params: {
          tanggal,
          days: String(period),
          ...(selectedBranchId ? { branch_id: selectedBranchId } : {}),
        },
      });
      setTransactions(Array.isArray(res.data?.data) ? res.data.data : []);
      if (res.data?.jam_buka) setJamBuka(res.data.jam_buka);
      if (res.data?.jam_tutup) setJamTutup(res.data.jam_tutup);
    } catch (err: any) {
      setTransactions([]);
      setError(err.response?.data?.message || 'Gagal memuat rekap dan omset.');
    } finally {
      setLoading(false);
    }
  }, [tanggal, period, selectedBranchId]);

  useEffect(() => {
    fetchRekap();
  }, [fetchRekap]);

  const totalOmset = useMemo(
    () => transactions.reduce((sum, q) => sum + Number(q.harga || 0), 0),
    [transactions]
  );

  const avgPerCustomer = useMemo(
    () => (transactions.length > 0 ? Math.round(totalOmset / transactions.length) : 0),
    [totalOmset, transactions.length]
  );

  const chartPoints = useMemo<OmsetChartPoint[]>(() => {
    if (period === 1) {
      const openHour = Math.max(0, Math.min(23, parseInt(jamBuka.slice(0, 2), 10) || 8));
      const closeHour = Math.max(openHour + 1, Math.min(23, parseInt(jamTutup.slice(0, 2), 10) || 12));
      const endHour = jamTutup.endsWith(':00') ? closeHour : closeHour + 1;
      const buckets: Record<number, { omset: number; count: number }> = {};

      for (let h = openHour; h <= endHour; h++) {
        buckets[h] = { omset: 0, count: 0 };
      }

      transactions.forEach((tx) => {
        const h = parseInt(String(tx.jam_mulai || '').slice(0, 2), 10);
        if (!Number.isNaN(h)) {
          if (!buckets[h]) buckets[h] = { omset: 0, count: 0 };
          buckets[h].omset += Number(tx.harga || 0);
          buckets[h].count += 1;
        }
      });

      return Object.keys(buckets)
        .map(Number)
        .sort((a, b) => a - b)
        .map((h) => {
          const hh = `${String(h).padStart(2, '0')}:00`;
          const b = buckets[h];
          const isBreakOrClosed = h > closeHour || (h === closeHour && jamTutup.endsWith(':00'));
          return {
            key: hh,
            label: hh,
            fullLabel: hh,
            omset: b.omset,
            count: b.count,
            sublabel:
              b.count > 0
                ? metric === 'omset'
                  ? `Rata-rata Rp ${Math.round(b.omset / b.count).toLocaleString('id-ID')}`
                  : `Omset Rp ${b.omset.toLocaleString('id-ID')}`
                : isBreakOrClosed
                  ? 'Jam Istirahat Studio'
                  : 'Belum ada transaksi',
          };
        });
    }

    const dates = buildDateRange(tanggal, period);
    const byDate: Record<string, { omset: number; count: number }> = {};
    dates.forEach((d) => {
      byDate[d] = { omset: 0, count: 0 };
    });

    transactions.forEach((tx) => {
      const d = String(tx.tanggal || '').slice(0, 10);
      if (byDate[d]) {
        byDate[d].omset += Number(tx.harga || 0);
        byDate[d].count += 1;
      }
    });

    return dates.map((d) => {
      const b = byDate[d];
      const short = formatShortDate(d);
      return {
        key: d,
        label: short,
        fullLabel: `${short} ${d.slice(0, 4)}`,
        omset: b.omset,
        count: b.count,
        sublabel:
          b.count > 0
            ? metric === 'omset'
              ? `Rata-rata Rp ${Math.round(b.omset / b.count).toLocaleString('id-ID')}`
              : `Omset Rp ${b.omset.toLocaleString('id-ID')}`
            : 'Tidak ada transaksi',
      };
    });
  }, [transactions, period, tanggal, jamBuka, jamTutup, metric]);

  const chartTitle =
    period === 1
      ? `TREN TRANSAKSI PER JAM (${tanggal === todayStr ? 'HARI INI' : formatShortDate(tanggal).toUpperCase()})`
      : `TREN TRANSAKSI HARIAN (${period} HARI TERAKHIR)`;

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return transactions;
    return transactions.filter((tx) =>
      [tx.nomor, tx.nama, tx.treatment, tx.tanggal]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [transactions, searchQuery]);

  const periodSuffix =
    period === 1 ? (tanggal === todayStr ? 'Hari Ini' : formatShortDate(tanggal)) : `${period} Hari Terakhir`;

  const handleDownloadCsv = () => {
    const totalNominal = filteredTransactions.reduce((sum, tx) => sum + Number(tx.harga || 0), 0);
    const rows: Array<Array<string | number>> = filteredTransactions.map((tx, idx) => [
      idx + 1,
      tx.nomor,
      tx.tanggal,
      tx.nama,
      tx.treatment,
      tx.jam_mulai,
      tx.jam_selesai,
      tx.status,
      Number(tx.harga || 0),
    ]);
    rows.push(['TOTAL', '', '', `${filteredTransactions.length} transaksi`, '', '', '', '', totalNominal]);

    const periodTag = period === 1 ? 'harian' : `${period}-hari`;
    downloadCsv(
      `rekap-omset-${tanggal}-${periodTag}.csv`,
      ['No', 'Nomor Antrean', 'Tanggal', 'Pelanggan', 'Layanan', 'Jam Mulai (WIB)', 'Jam Selesai (WIB)', 'Status', 'Nominal (Rp)'],
      rows
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-600">
            LAPORAN HARIAN
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-neutral-900 font-headline">
            REKAP &amp; OMSET
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <select
            value={selectedBranchId}
            onChange={(e) => setSelectedBranchId(e.target.value)}
            aria-label="Filter cabang rekap omset"
            className="h-10 px-3 rounded-xl bg-[#1c2432] border border-white/15 text-white text-xs font-semibold"
          >
            <option value="">Semua Cabang</option>
            {branches.map((br) => (
              <option key={br.id} value={br.id}>
                {br.nama_cabang}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={loading || filteredTransactions.length === 0}
            className="h-10 px-4 rounded-xl bg-[#1c2432] hover:bg-[#253144] border border-white/15 text-white text-xs font-headline font-black uppercase tracking-wider shadow-lg cursor-pointer flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <span className="material-symbols-outlined text-[16px]">download</span>
            <span>Download CSV</span>
          </button>
          <input
            type="date"
            aria-label="Pilih tanggal acuan rekap"
            value={tanggal}
            onChange={(e) => {
              if (e.target.value) setTanggal(e.target.value);
            }}
            className="h-10 px-3 rounded-xl bg-[#1c2432] border border-white/15 hover:border-slate-300/35 text-white text-xs font-bold [color-scheme:dark] cursor-pointer transition-all focus:outline-none focus:border-[#9cb4cc]"
          />
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs">
          {error}
        </div>
      )}

      {/* Grafik Interaktif Tren Transaksi & Omset */}
      <OmsetTrendChart
        title={chartTitle}
        points={chartPoints}
        metric={metric}
        onMetricChange={setMetric}
        period={period}
        onPeriodChange={setPeriod}
        loading={loading}
      />

      {/* Ringkasan */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="metallic-glass rounded-2xl p-5 bg-[#1c2432]/95 border border-white/15 shadow-xl text-white transition-all duration-300 ease-out hover:-translate-y-1 hover:scale-[1.02] hover:border-slate-300/40 hover:bg-[#1c2635] hover:shadow-[0_20px_40px_rgba(0,0,0,0.4),0_0_20px_rgba(155,183,212,0.2)] active:scale-[0.98]">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
            Total Omset ({periodSuffix})
          </span>
          <div className="font-headline font-black text-2xl mt-1 text-emerald-300 tabular-nums">
            Rp {totalOmset.toLocaleString('id-ID')}
          </div>
        </div>
        <div className="metallic-glass rounded-2xl p-5 bg-[#1c2432]/95 border border-white/15 shadow-xl text-white transition-all duration-300 ease-out hover:-translate-y-1 hover:scale-[1.02] hover:border-slate-300/40 hover:bg-[#1c2635] hover:shadow-[0_20px_40px_rgba(0,0,0,0.4),0_0_20px_rgba(155,183,212,0.2)] active:scale-[0.98]">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
            Layanan Selesai ({periodSuffix})
          </span>
          <div className="font-headline font-black text-2xl mt-1 tabular-nums">{transactions.length}</div>
        </div>
        <div className="metallic-glass rounded-2xl p-5 bg-[#1c2432]/95 border border-white/15 shadow-xl text-white transition-all duration-300 ease-out hover:-translate-y-1 hover:scale-[1.02] hover:border-slate-300/40 hover:bg-[#1c2635] hover:shadow-[0_20px_40px_rgba(0,0,0,0.4),0_0_20px_rgba(155,183,212,0.2)] active:scale-[0.98]">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
            Rata-rata Transaksi / Cust
          </span>
          <div className="font-headline font-black text-2xl mt-1 text-[#cbd9e6] tabular-nums">
            Rp {avgPerCustomer.toLocaleString('id-ID')}
          </div>
        </div>
      </div>

      {/* Tabel Transaksi + Search Bar */}
      <div className="metallic-glass rounded-2xl overflow-hidden bg-[#1c2432]/95 border border-white/15 shadow-2xl transition-all duration-300 ease-out hover:border-slate-300/35 hover:shadow-[0_24px_50px_rgba(0,0,0,0.42),0_0_24px_rgba(155,183,212,0.16)]">
        <div className="px-5 py-4 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <span className="material-symbols-outlined text-[18px] text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
              search
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari transaksi, pelanggan, atau layanan..."
              className="w-full h-10 pl-9 pr-9 rounded-xl bg-[#141b25] border border-white/15 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#9cb4cc]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer p-0.5"
              >
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            )}
          </div>
          <span className="text-xs text-slate-400 shrink-0">
            {filteredTransactions.length !== transactions.length
              ? `${filteredTransactions.length} dari ${transactions.length} transaksi`
              : `${transactions.length} transaksi selesai`}
          </span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Memuat rekap dari database...</div>
        ) : transactions.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-xs">
            Belum ada layanan berstatus Selesai pada rentang {periodSuffix}.
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-xs space-y-2">
            <p className="font-bold text-white uppercase">Tidak Ada Transaksi yang Cocok</p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold uppercase cursor-pointer"
            >
              Reset Pencarian
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm text-slate-200">
              <thead className="bg-[#141b25] text-[10px] uppercase tracking-wider text-slate-300 border-b border-white/10">
                <tr>
                  <th className="px-5 py-3">Nomor</th>
                  {period > 1 && <th className="px-5 py-3">Tanggal</th>}
                  <th className="px-5 py-3">Pelanggan</th>
                  <th className="px-5 py-3">Layanan</th>
                  <th className="px-5 py-3">Waktu</th>
                  <th className="px-5 py-3 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredTransactions.map((q) => (
                  <tr key={q.id || `${q.tanggal}-${q.nomor}`} className="hover:bg-white/5">
                    <td className="px-5 py-3.5 font-bold text-white">{q.nomor}</td>
                    {period > 1 && <td className="px-5 py-3.5 whitespace-nowrap text-slate-300">{q.tanggal}</td>}
                    <td className="px-5 py-3.5">{q.nama}</td>
                    <td className="px-5 py-3.5">{q.treatment}</td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-slate-300">
                      {q.jam_mulai} - {q.jam_selesai} WIB
                    </td>
                    <td className="px-5 py-3.5 text-right font-bold text-emerald-300 tabular-nums">
                      Rp {Number(q.harga || 0).toLocaleString('id-ID')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
