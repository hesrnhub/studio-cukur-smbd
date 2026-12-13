import { useState, useEffect, useCallback, useMemo } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { getNext7DaysWIB, getEmptyQueueCopy } from '../../lib/jam';
import { studio } from '../../data/studio';
import LiveQueueFilterBar, { filterQueueRows } from '../../components/LiveQueueFilterBar';

export default function CustomerAntreanView({
  onOpenTicket,
  onCancelTicket,
  refreshKey = 0,
}: {
  onOpenTicket?: (ticket: any) => void;
  onCancelTicket?: (ticket: { id: string; nomor: string; jam_mulai: string; tanggal?: string; harga?: number }) => void;
  refreshKey?: number;
}) {
  const { user } = useAuth();
  const userName = user?.fullName || 'Pelanggan';
  const days = useMemo(() => getNext7DaysWIB(), []);
  const [selectedDate, setSelectedDate] = useState(days[0].id);
  const [branches, setBranches] = useState<Array<{ id: string; nama_cabang: string }>>([]);
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('semua');
  const [queueData, setQueueData] = useState<any[]>([]);
  const [meta, setMeta] = useState<{
    buka: boolean;
    buka_tanggal: boolean | null;
    alasan_tutup: string | null;
    jam_buka?: string;
    jam_tutup?: string;
    tanggal?: string;
    hari?: string;
  }>({
    buka: true,
    buka_tanggal: null,
    alasan_tutup: null,
  });
  const [loading, setLoading] = useState(true);

  const isToday = selectedDate === days[0].id;
  const jamBukaTampil = (meta.jam_buka || studio.jamBuka).replace(':', '.');
  const jamTutupTampil = (meta.jam_tutup || studio.jamTutup).replace(':', '.');

  const handleSelectDate = useCallback(
    (nextDate: string) => {
      const minId = days[0]?.id;
      const maxId = days[days.length - 1]?.id;
      if (!nextDate || (minId && nextDate < minId)) {
        if (minId) setSelectedDate(minId);
        return;
      }
      if (maxId && nextDate > maxId) {
        setSelectedDate(maxId);
        return;
      }
      setSelectedDate(nextDate);
    },
    [days]
  );

  useEffect(() => {
    api.get('/branches')
      .then((res) => {
        const list = Array.isArray(res.data?.data) ? res.data.data : [];
        setBranches(list);
        if (list.length > 0) setSelectedBranchId((prev) => prev || list[0].id);
      })
      .catch(() => setBranches([]));
  }, []);

  const fetchLive = useCallback(async () => {
    try {
      const res = await api.get('/queues/live', {
        params: { tanggal: selectedDate, ...(selectedBranchId ? { branch_id: selectedBranchId } : {}) },
      });
      setMeta({
        buka: Boolean(res.data?.buka_sekarang ?? res.data?.buka),
        buka_tanggal: typeof res.data?.buka === 'boolean' ? res.data.buka : null,
        alasan_tutup: res.data?.alasan_tutup || null,
        jam_buka: res.data?.jam_buka,
        jam_tutup: res.data?.jam_tutup,
        tanggal: res.data?.tanggal,
        hari: res.data?.hari,
      });
      setQueueData(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch {
      setQueueData([]);
    } finally {
      setLoading(false);
    }
  }, [selectedDate, selectedBranchId]);

  useEffect(() => {
    setLoading(true);
    fetchLive();
    const timer = setInterval(fetchLive, 10000);
    return () => clearInterval(timer);
  }, [fetchLive, refreshKey]);

  const activeServing = queueData.find((q) => String(q.status).toLowerCase() === 'dilayani');
  const myTicket = queueData.find(
    (q) => q.is_mine && ['menunggu', 'dipanggil', 'dilayani'].includes(String(q.status).toLowerCase())
  );
  const waitingCount = queueData.filter((q) => String(q.status).toLowerCase() === 'menunggu').length;
  const filteredQueues = useMemo(
    () => filterQueueRows(queueData, searchQuery, statusFilter),
    [queueData, searchQuery, statusFilter]
  );

  const emptyCopy = getEmptyQueueCopy({
    buka: meta.buka_tanggal,
    alasanTutup: meta.alasan_tutup,
    isToday,
    selectedDate,
    tanggalLabel: meta.hari ? `${meta.hari}, ${meta.tanggal || selectedDate}` : meta.tanggal || selectedDate,
    audience: 'customer',
  });

  const getBadgeStyle = (status: string) => {
    const s = String(status || '').toLowerCase();
    if (s === 'dilayani') return 'bg-white text-neutral-900 font-black';
    if (s === 'dipanggil') return 'bg-blue-400 text-neutral-900 font-bold';
    if (s === 'selesai') return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
    if (s === 'batal') return 'bg-[#9e3546]/20 text-[#f0c4cb] border border-[#c97885]/40';
    if (s === 'skip') return 'bg-slate-600/30 text-slate-300 border border-white/10';
    return 'bg-[#2a3647] text-slate-200 border border-white/10';
  };

  return (
    <div className="w-full max-w-full min-w-0 bg-transparent flex-grow overflow-x-hidden">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-4 sm:space-y-8 pb-28 sm:pb-16 min-w-0">
        {/* Page Title */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-5 pb-3 sm:pb-4 border-b border-black/10">
          <div className="space-y-1 sm:space-y-1.5">
            <span className="block text-[10px] sm:text-xs font-bold uppercase tracking-widest text-slate-700 font-headline">
              LIVE MONITOR
            </span>
            <h1 className="text-xl sm:text-4xl lg:text-5xl font-black uppercase tracking-tight text-neutral-900 font-headline">
              ANTREAN REAL-TIME
            </h1>
            <p className="font-body text-[11px] sm:text-sm font-medium text-slate-700 max-w-2xl leading-relaxed">
              Pantau antrean berjalan dan giliran pangkas rambut anda secara real-time.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {branches.length > 0 && (
              <select
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                aria-label="Pilih cabang antrean"
                className="h-9 px-3 rounded-full bg-[#18212c]/90 border border-white/15 text-xs font-semibold text-white"
              >
                {branches.map((br) => (
                  <option key={br.id} value={br.id}>
                    {br.nama_cabang}
                  </option>
                ))}
              </select>
            )}
            <div className="inline-flex items-center gap-2 rounded-full bg-[#18212c]/90 border border-white/15 px-3 py-1.5 text-[10px] sm:text-xs font-semibold tracking-wider text-white shadow-md">
              <span className="h-2 w-2 rounded-full bg-[#7b92ad] animate-pulse" />
              <span>LIVE ANTREAN AKTIF</span>
            </div>
          </div>
        </div>

        {/* Operational Suspension Notice Banner if closed */}
        {!meta.buka && (
          <div className="animate-cardFadeIn flex items-center p-3.5 rounded-xl bg-[#362736]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs shadow-lg">
            <div>
              <span className="font-headline font-black uppercase tracking-wider text-[#f0c4cb] mr-2">
                Pemberitahuan:
              </span>
              <span className="text-slate-200">
                {meta.alasan_tutup || 'Studio sedang tutup untuk tanggal ini.'}
              </span>
            </div>
          </div>
        )}

        {/* Top Hero Banner */}
        <div className="animate-cardFadeIn metallic-glass rounded-2xl p-5 sm:p-7 bg-[#1c2432]/95 border border-white/20 shadow-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#50667f]/30 text-[#9cb4cc] border border-[#728aa6]/40">
              <span>Jam Operasional: {jamBukaTampil} - {jamTutupTampil} WIB</span>
            </span>
            <h2 className="font-headline text-xl sm:text-3xl font-black text-white uppercase">
              Hai, {userName}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">
              Selamat datang di Studio Cukur Boyolali. Pantau antrean Anda atau reservasi jadwal cukur baru.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 shrink-0">
            <div className="p-4 rounded-xl bg-[#141b25] border border-white/10">
              <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-bold">Sedang Dilayani</span>
              <span className="font-headline font-black text-2xl text-white mt-1 block">
                {activeServing ? activeServing.nomor : '-'}
              </span>
              <span className="text-[11px] text-slate-400 truncate block">
                {activeServing ? activeServing.treatment : 'Belum ada'}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-[#141b25] border border-white/10">
              <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-bold">Tiket Anda</span>
              <span className="font-headline font-black text-2xl text-[#9cb4cc] mt-1 block">
                {myTicket ? myTicket.nomor : '-'}
              </span>
              <span className="text-[11px] text-slate-400 truncate block">
                {myTicket ? `${myTicket.jam_mulai} WIB (${myTicket.status})` : 'Tidak ada tiket aktif'}
              </span>
            </div>
          </div>
        </div>

        {/* My Ticket Action Bar if active */}
        {myTicket && (
          <div className="animate-cardFadeIn metallic-glass rounded-2xl p-4 sm:p-5 bg-[#1c2432]/95 border border-blue-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-300">TIKET AKTIF ANDA</span>
              <p className="text-sm font-bold text-white">
                {myTicket.nomor} — {myTicket.treatment}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {onOpenTicket && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenTicket({
                      ...myTicket,
                      tanggal: myTicket.tanggal || meta.tanggal || selectedDate,
                    })
                  }
                  className="px-4 py-2 rounded-xl bg-white text-neutral-900 font-headline font-bold text-xs uppercase tracking-wider cursor-pointer"
                >
                  Detail Tiket
                </button>
              )}
              {String(myTicket.status).toLowerCase() === 'menunggu' && onCancelTicket && (
                <button
                  type="button"
                  onClick={() =>
                    onCancelTicket({
                      id: myTicket.id,
                      nomor: myTicket.nomor,
                      jam_mulai: myTicket.jam_mulai,
                      tanggal: meta.tanggal,
                      harga: myTicket.harga,
                    })
                  }
                  className="px-4 py-2 rounded-xl bg-[#9e3546]/20 hover:bg-[#9e3546]/35 border border-[#c97885]/40 text-[#f0c4cb] font-headline font-bold text-xs uppercase tracking-wider cursor-pointer transition-all active:scale-95"
                >
                  Batalkan
                </button>
              )}
            </div>
          </div>
        )}

        {/* Queue Table (terhubung langsung dengan filter & pencarian hari) */}
        <div className="animate-cardFadeIn metallic-glass rounded-2xl overflow-hidden bg-[#1c2432]/95 border border-white/15 shadow-2xl">
          <LiveQueueFilterBar
            title={`Daftar Antrean ${isToday ? 'Hari Ini' : `(${meta.hari ? `${meta.hari}, ${meta.tanggal}` : selectedDate})`}`}
            countLabel={
              filteredQueues.length !== queueData.length
                ? `${filteredQueues.length} dari ${queueData.length} antrean`
                : `${queueData.length} antrean`
            }
            days={days}
            selectedDate={selectedDate}
            onSelectDate={handleSelectDate}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
          />

          {loading ? (
            <div className="p-8 text-center text-slate-400 text-sm">Memuat antrean...</div>
          ) : queueData.length === 0 ? (
            <div className="p-10 text-center text-slate-400 space-y-2">
              <span className="material-symbols-outlined text-4xl text-slate-500">
                {emptyCopy.isOpenDate ? 'event_seat' : 'event_busy'}
              </span>
              <p className="text-sm font-bold text-white uppercase">
                {emptyCopy.title}
              </p>
              <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                {emptyCopy.description}
              </p>
            </div>
          ) : filteredQueues.length === 0 ? (
            <div className="p-10 text-center text-slate-400 space-y-3">
              <span className="material-symbols-outlined text-4xl text-slate-500">search_off</span>
              <p className="text-sm font-bold text-white uppercase">Tidak Ada Hasil Pencarian</p>
              <p className="text-xs text-slate-400">
                Tidak ada antrean yang cocok dengan filter atau kata kunci Anda.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('semua');
                }}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-headline font-bold uppercase tracking-wider cursor-pointer"
              >
                Reset Filter
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#141b25] text-[10px] sm:text-[11px] uppercase tracking-wider text-slate-300 border-b border-white/10">
                  <tr>
                    <th className="px-5 py-3">Nomor</th>
                    <th className="px-5 py-3">Pelanggan</th>
                    <th className="px-5 py-3">Layanan</th>
                    <th className="px-5 py-3">Jam</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-slate-200">
                  {filteredQueues.map((q) => (
                    <tr key={`${q.nomor}-${q.blok}`} className={q.is_mine ? 'bg-blue-500/10' : ''}>
                      <td className="px-5 py-3.5 font-headline font-black text-white">
                        {q.nomor} {q.is_mine && <span className="ml-1 text-[10px] text-blue-300">(Anda)</span>}
                      </td>
                      <td className="px-5 py-3.5">{q.nama}</td>
                      <td className="px-5 py-3.5">
                        <div>{q.treatment}</div>
                        {q.nama_kapster && <div className="text-[10px] text-[#9cb4cc]">Kapster: {q.nama_kapster}</div>}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {q.jam_mulai} - {q.jam_selesai}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] uppercase tracking-wider ${getBadgeStyle(q.status)}`}>
                          {q.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
