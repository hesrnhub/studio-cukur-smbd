import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

function formatTanggalTiket(dateStr?: string): string {
  if (!dateStr) return '-';
  const clean = String(dateStr).slice(0, 10);
  const dt = new Date(`${clean}T00:00:00+07:00`);
  if (Number.isNaN(dt.getTime())) return clean;
  return dt.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
}

const ACTIVE_STATUSES = new Set(['menunggu', 'dipanggil', 'dilayani']);

export default function CustomerTiketSayaView({
  onCancelTicket,
  onNavigateToBooking,
  refreshKey = 0,
}: {
  onCancelTicket?: (ticket: { id: string; nomor: string; jam_mulai: string; tanggal?: string; harga?: number }) => void;
  onNavigateToBooking?: () => void;
  refreshKey?: number;
}) {
  const { user } = useAuth();
  const [tickets, setTickets] = useState<any[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [showAllModal, setShowAllModal] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchMyTickets = useCallback(async () => {
    setLoading(true);
    try {
      if (user?.id) {
        const txRes = await api.get(`/users/${user.id}/transactions`, {
          params: { jenis: 'layanan', page: 1, limit: 50 },
        });
        const txRows = Array.isArray(txRes.data?.data) ? txRes.data.data : [];
        const activeList = txRows
          .filter((t: any) => ACTIVE_STATUSES.has(String(t.status || '').toLowerCase()))
          .sort((a: any, b: any) => String(a.waktu || '').localeCompare(String(b.waktu || '')))
          .map((t: any) => ({
            id: t.id,
            nomor: t.nomor,
            treatment: t.treatment,
            jam_mulai: t.jam_mulai,
            jam_selesai: t.jam_selesai,
            status: t.status,
            tanggal: t.waktu ? String(t.waktu).slice(0, 10) : undefined,
            nominal: t.nominal,
            harga: t.nominal,
            nama_cabang: t.nama_cabang,
            nama_kapster: t.nama_kapster,
          }));
        setTickets(activeList);
        return;
      }

      const liveRes = await api.get('/queues/live');
      const liveItems = Array.isArray(liveRes.data?.data) ? liveRes.data.data : [];
      const activeLive = liveItems
        .filter((q: any) => q.is_mine && ACTIVE_STATUSES.has(String(q.status || '').toLowerCase()))
        .map((q: any) => ({
          id: q.id,
          nomor: q.nomor,
          treatment: q.treatment,
          jam_mulai: q.jam_mulai,
          jam_selesai: q.jam_selesai,
          status: q.status,
          tanggal: liveRes.data?.tanggal,
          urutan: q.urutan,
          harga: q.harga,
          nama_cabang: q.nama_cabang,
          nama_kapster: q.nama_kapster,
        }));
      setTickets(activeLive);
    } catch {
      setTickets([]);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchMyTickets();
  }, [fetchMyTickets, refreshKey]);

  useEffect(() => {
    if (!showAllModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAllModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showAllModal]);

  const totalPages = Math.max(1, tickets.length);
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const activeTicket = tickets[safePage - 1] || null;

  return (
    <div className="w-full max-w-full min-w-0 bg-transparent flex-grow overflow-x-hidden">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-4 sm:space-y-8 pb-28 sm:pb-16 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-5 pb-3 sm:pb-4 border-b border-black/10">
          <div className="space-y-1 sm:space-y-1.5">
            <span className="block text-[10px] sm:text-xs font-bold uppercase tracking-widest text-slate-700 font-headline">
              RESERVASI SAAT INI
            </span>
            <h1 className="text-xl sm:text-4xl lg:text-5xl font-black uppercase tracking-tight text-neutral-900 font-headline">
              MY TICKET
            </h1>
            <p className="font-body text-[11px] sm:text-sm font-medium text-slate-700 max-w-2xl leading-relaxed">
              Pantau seluruh status tiket antrean aktif Anda secara real-time.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {tickets.length > 0 && (
              <button
                type="button"
                onClick={() => setShowAllModal(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#9cb4cc] hover:bg-[#b0c6dc] px-3.5 py-1.5 text-[10px] sm:text-xs font-headline font-black uppercase tracking-wider text-[#111822] shadow-md cursor-pointer transition-all hover:scale-[1.02] active:scale-95"
              >
                <span className="material-symbols-outlined text-[15px]">confirmation_number</span>
                <span>Lihat Semua Tiket ({tickets.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={fetchMyTickets}
              className="inline-flex items-center gap-2 rounded-full bg-[#18212c]/90 border border-white/15 px-3.5 py-1.5 text-[10px] sm:text-xs font-semibold tracking-wider text-white shadow-md cursor-pointer hover:bg-[#223041]"
            >
              <span className="material-symbols-outlined text-[15px]">refresh</span>
              <span>PERBARUI STATUS</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="metallic-glass rounded-2xl p-8 text-center text-slate-300 text-sm bg-[#1c2432]/95 border border-white/20">
            Memuat tiket aktif dari database...
          </div>
        ) : tickets.length === 0 ? (
          <div className="animate-cardFadeIn metallic-glass rounded-2xl p-10 text-center bg-[#1c2432]/95 border border-white/20 space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-300">
              <span className="material-symbols-outlined text-3xl">confirmation_number</span>
            </div>
            <div className="space-y-1">
              <h3 className="font-headline font-black text-lg text-white uppercase">
                Belum Ada Tiket Aktif
              </h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Anda belum memiliki antrean aktif di database saat ini. Silakan ambil slot jadwal di halaman Booking.
              </p>
            </div>
            {onNavigateToBooking && (
              <button
                type="button"
                onClick={onNavigateToBooking}
                className="px-5 py-2.5 rounded-xl bg-white text-neutral-900 font-headline font-black text-xs uppercase tracking-wider cursor-pointer hover:bg-slate-100"
              >
                BOOKING SEKARANG
              </button>
            )}
          </div>
        ) : activeTicket && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
            <div className="lg:col-span-7 space-y-4">
              {(() => {
                const ticket = activeTicket;
                const canCancel = String(ticket.status).toLowerCase() === 'menunggu';
                const ticketPrice = ticket?.harga ?? ticket?.nominal ?? null;
                return (
                  <div
                    key={ticket.id || `${ticket.nomor}-${safePage}`}
                    className="animate-cardFadeIn metallic-glass rounded-2xl overflow-hidden shadow-2xl bg-[#1c2432]/95 border border-white/20"
                  >
                    <div className="h-1 w-full bg-gradient-to-r from-[#7b92ad] via-white to-[#7b92ad]" />
                    <div className="p-5 sm:p-7 space-y-5">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <h2 className="font-headline font-black text-sm text-white tracking-wider uppercase">
                            {ticket.nama_cabang || 'STUDIO CUKUR BOYOLALI'}
                          </h2>
                          <p className="text-[10px] text-slate-400 uppercase tracking-widest font-semibold">
                            CHAIR RESERVATION PASS {tickets.length > 1 ? `• TIKET ${safePage}/${tickets.length}` : ''}
                          </p>
                        </div>
                        <span className="px-3 py-1 rounded-full text-[11px] font-headline font-bold uppercase tracking-wider bg-blue-500/20 text-blue-200 border border-blue-400/30">
                          {ticket.status}
                        </span>
                      </div>

                      <div className="p-5 rounded-xl bg-[#141b25] border border-white/10 text-center space-y-1">
                        <span className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">
                          NOMOR ANTREAN ANDA
                        </span>
                        <div className="font-headline font-black text-4xl sm:text-5xl text-white tracking-tight">
                          {ticket.nomor}
                        </div>
                        <p className="text-xs text-slate-300">{user?.fullName || '-'}</p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
                          <span className="block text-[10px] uppercase text-slate-400 font-bold">Layanan</span>
                          <span className="font-bold text-white mt-0.5 block">{ticket.treatment}</span>
                        </div>
                        <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
                          <span className="block text-[10px] uppercase text-slate-400 font-bold">Jadwal Slot</span>
                          <span className="font-bold text-white mt-0.5 block">
                            {ticket.tanggal ? `${formatTanggalTiket(ticket.tanggal)} • ` : ''}
                            {ticket.jam_mulai} - {ticket.jam_selesai} WIB
                          </span>
                        </div>
                        {ticket.nama_kapster && (
                          <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 sm:col-span-2">
                            <span className="block text-[10px] uppercase text-slate-400 font-bold">Kapster</span>
                            <span className="font-bold text-[#9cb4cc] mt-0.5 block">{ticket.nama_kapster}</span>
                          </div>
                        )}
                      </div>

                      {/* Rincian Harga */}
                      <div className="p-3.5 sm:p-4 rounded-xl bg-[#141b25] border border-white/10 space-y-2 text-xs">
                        <span className="block text-[10px] uppercase text-slate-400 font-bold tracking-wider">
                          Rincian Harga
                        </span>
                        <div className="flex items-center justify-between gap-2 text-slate-300">
                          <span className="truncate">{ticket.treatment}</span>
                          <span className="font-semibold text-white tabular-nums shrink-0">
                            {ticketPrice !== null ? `Rp ${Number(ticketPrice).toLocaleString('id-ID')}` : '-'}
                          </span>
                        </div>
                        <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                            Total Bayar (Di Kasir)
                          </span>
                          <span className="font-headline font-black text-sm sm:text-base text-[#cbd9e6] tabular-nums shrink-0">
                            {ticketPrice !== null ? `Rp ${Number(ticketPrice).toLocaleString('id-ID')}` : '-'}
                          </span>
                        </div>
                      </div>

                      {canCancel && onCancelTicket && (
                        <button
                          type="button"
                          onClick={() =>
                            onCancelTicket({
                              id: ticket.id,
                              nomor: ticket.nomor,
                              jam_mulai: ticket.jam_mulai,
                              tanggal: ticket.tanggal,
                              harga: ticketPrice ?? undefined,
                            })
                          }
                          className="w-full h-11 rounded-xl bg-[#9e3546]/20 hover:bg-[#9e3546]/35 border border-[#c97885]/40 text-[#f0c4cb] text-xs font-headline font-bold uppercase tracking-wider transition-all cursor-pointer active:scale-[0.98]"
                        >
                          BATALKAN ANTREAN INI
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Pagination Tiket Aktif */}
              {totalPages > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#1c2432]/95 border border-white/15 px-4 py-3 shadow-lg">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="px-3.5 py-2 rounded-xl bg-[#121822] border border-white/15 text-xs font-headline font-bold uppercase tracking-wider text-white disabled:opacity-40 cursor-pointer hover:bg-[#232f42] transition-colors"
                  >
                    Sebelumnya
                  </button>

                  <div className="flex items-center gap-1.5 flex-wrap justify-center">
                    {tickets.map((t, idx) => {
                      const pageNum = idx + 1;
                      const isCurrent = pageNum === safePage;
                      return (
                        <button
                          key={t.id || pageNum}
                          type="button"
                          onClick={() => setCurrentPage(pageNum)}
                          className={`min-w-8 h-8 px-2.5 rounded-lg text-xs font-headline font-black transition-all cursor-pointer ${
                            isCurrent
                              ? 'bg-[#9cb4cc] text-[#111822] shadow-sm'
                              : 'bg-[#121822] text-slate-300 border border-white/10 hover:text-white hover:border-white/30'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="px-3.5 py-2 rounded-xl bg-[#121822] border border-white/15 text-xs font-headline font-bold uppercase tracking-wider text-white disabled:opacity-40 cursor-pointer hover:bg-[#232f42] transition-colors"
                  >
                    Berikutnya
                  </button>
                </div>
              )}
            </div>

            {/* Card 2: PANDUAN & KEBIJAKAN STUDIO */}
            <div className="animate-cardFadeIn lg:col-span-5 lg:sticky lg:top-24 metallic-glass group relative rounded-xl sm:rounded-2xl p-3.5 sm:p-6 space-y-2.5 sm:space-y-4 shadow-xl backdrop-blur-md bg-[#1c2432]/95 border border-white/20 transition-all duration-300 ease-out hover:-translate-y-1 hover:scale-[1.01] hover:border-slate-300/40 hover:bg-[#1c2635] hover:shadow-[0_24px_50px_rgba(0,0,0,0.4),0_0_24px_rgba(155,183,212,0.2)] overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#7b92ad]/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              <div className="flex items-center gap-2 pb-2 border-b border-white/10">
                <span className="material-symbols-outlined text-[#9cb4cc] text-[18px] transition-transform duration-300 group-hover:scale-110">
                  verified_user
                </span>
                <h3 className="font-headline font-black text-xs uppercase tracking-wider text-white">
                  PANDUAN &amp; KEBIJAKAN STUDIO
                </h3>
              </div>

              <ul className="space-y-3.5 text-xs text-slate-300 font-body">
                <li className="flex items-start gap-2">
                  <span className="text-[#9cb4cc] font-bold select-none">•</span>
                  <span>
                    <strong className="text-white">Ketepatan Waktu:</strong> Harap tiba 10 menit sebelum jam reservasi Anda.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#9cb4cc] font-bold select-none">•</span>
                  <span>
                    <strong className="text-white">Status Antrean Terhubung:</strong> Nomor pada halaman ini tersinkronisasi di studio.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#9cb4cc] font-bold select-none">•</span>
                  <span>
                    <strong className="text-white">Pembatalan Bebas:</strong> Batal gratis kapan saja minimal 10 menit sebelum waktu kedatangan.
                  </span>
                </li>
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* Modal Lihat Semua Tiket Aktif */}
      {showAllModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn"
          onClick={() => setShowAllModal(false)}
        >
          <div
            className="relative w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-2xl bg-[#1c2432]/98 border border-white/20 text-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#9bb7d4]/70 to-transparent" />

            <div className="px-5 sm:px-6 py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3 className="font-headline font-black text-base sm:text-lg uppercase tracking-tight text-white">
                  SEMUA TIKET AKTIF ({tickets.length})
                </h3>
                <p className="text-xs text-slate-400">Pilih tiket untuk melihat detail lengkapnya</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAllModal(false)}
                aria-label="Tutup daftar tiket"
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-3">
              {tickets.map((t, idx) => {
                const pageNum = idx + 1;
                const isSelected = pageNum === safePage;
                const tPrice = t?.harga ?? t?.nominal ?? null;
                const canCancelT = String(t.status).toLowerCase() === 'menunggu';
                return (
                  <div
                    key={t.id || `${t.nomor}-${idx}`}
                    className={`rounded-xl p-4 border transition-all space-y-2.5 text-xs ${
                      isSelected
                        ? 'bg-[#162030] border-[#9cb4cc]/70 shadow-[0_0_16px_rgba(155,183,212,0.2)]'
                        : 'bg-[#121822] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-lg bg-[#0d131b] border border-white/15 font-headline font-black text-xs text-white">
                          {t.nomor}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-headline font-bold uppercase bg-blue-500/20 text-blue-200 border border-blue-400/30">
                          {t.status}
                        </span>
                      </div>
                      <span className="font-headline font-black text-sm text-[#cbd9e6] tabular-nums">
                        {tPrice !== null ? `Rp ${Number(tPrice).toLocaleString('id-ID')}` : '-'}
                      </span>
                    </div>

                    <div>
                      <div className="font-headline font-bold text-sm text-white">{t.treatment}</div>
                      <div className="text-[11px] text-slate-300 mt-0.5">
                        {t.tanggal ? `${formatTanggalTiket(t.tanggal)} • ` : ''}
                        {t.jam_mulai} - {t.jam_selesai} WIB
                      </div>
                      <div className="text-[11px] text-[#9cb4cc] mt-0.5">
                        {[t.nama_cabang, t.nama_kapster ? `Kapster: ${t.nama_kapster}` : null]
                          .filter(Boolean)
                          .join(' • ')}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/10">
                      {canCancelT && onCancelTicket && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowAllModal(false);
                            onCancelTicket({
                              id: t.id,
                              nomor: t.nomor,
                              jam_mulai: t.jam_mulai,
                              tanggal: t.tanggal,
                              harga: tPrice ?? undefined,
                            });
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#9e3546]/20 hover:bg-[#9e3546]/35 border border-[#c97885]/40 text-[#f0c4cb] text-[11px] font-headline font-bold uppercase tracking-wider cursor-pointer"
                        >
                          Batalkan
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentPage(pageNum);
                          setShowAllModal(false);
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-[#9cb4cc] hover:bg-[#b0c6dc] text-[#111822] text-[11px] font-headline font-black uppercase tracking-wider cursor-pointer"
                      >
                        {isSelected ? 'Sedang Ditampilkan' : 'Tampilkan Tiket'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
