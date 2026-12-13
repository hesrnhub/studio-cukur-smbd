export default function TicketModal({ isOpen, onClose, ticketData }) {
    if (!isOpen) return null;

    const data = ticketData || {
        token: 'A-05',
        nama: 'Hilma Al',
        tanggal: 'Rabu, 26 Okt 2026',
        waktu: '10.15 WIB (Sesi 03)',
        layanan: 'Haircut Signature',
        total: 'Rp 45.000',
        status: 'CONFIRMED',
    };

    const displayTanggal =
        typeof data.tanggal === 'string' && /^\d{4}-\d{2}-\d{2}/.test(data.tanggal.trim())
            ? data.tanggal.trim().slice(0, 10)
            : data.tanggal || 'Rabu, 26 Okt 2026';

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn"
            onClick={onClose}
        >
            <div
                className="w-full max-w-[420px] max-h-[92dvh] overflow-y-auto rounded-2xl shadow-2xl text-sm border border-white/20 animate-scaleUp bg-[#1c2432]/98"
                style={{
                    boxShadow: '0 25px 60px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.25)',
                }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Modal Header */}
                <header className="px-5 pt-5 pb-4 flex items-center justify-between border-b border-white/10 bg-[#141b25]">
                    <div className="flex items-center space-x-2">
                        <h2 className="text-xs sm:text-[13px] font-black uppercase tracking-wide text-white font-display">
                            Rincian Tiket Kunjungan
                        </h2>
                    </div>
                    <button
                        type="button"
                        aria-label="Tutup modal"
                        onClick={onClose}
                        className="w-7 h-7 rounded-lg flex items-center justify-center bg-[#232d3b] hover:bg-[#2f3d50] border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                    >
                        <span className="material-symbols-outlined text-base">close</span>
                    </button>
                </header>

                {/* Modal Content Body */}
                <div className="p-5 space-y-4">
                    {/* Inner Highlight Card */}
                    <div className="rounded-xl p-4 border border-white/10 shadow-inner bg-[#141b25]">
                        <div className="flex items-start justify-between">
                            <div>
                                <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                    Nomor Antrean
                                </span>
                                <span className="text-3xl font-black text-white tracking-tight leading-none font-display">
                                    {data.token}
                                </span>
                            </div>
                            <div className="text-right">
                                <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                    Status
                                </span>
                                <span className="text-xs font-bold text-[#9cb4cc] tracking-wide uppercase font-display">
                                    {data.status || 'CONFIRMED'}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Service Details List (Nama, Waktu Sesi, Tanggal, Layanan, Harga) */}
                    <div className="p-4 rounded-xl bg-[#141b25] border border-white/10 space-y-3 text-xs">
                        <div className="flex justify-between items-center py-1 border-b border-white/5">
                            <span className="text-slate-400 font-medium">Nama Pelanggan</span>
                            <span className="text-right font-bold text-white font-headline">{data.nama}</span>
                        </div>
                        <div className="flex justify-between items-center py-1 border-b border-white/5">
                            <span className="text-slate-400 font-medium">Tanggal Kunjungan</span>
                            <span className="text-right font-semibold text-white">{displayTanggal}</span>
                        </div>
                        <div className="flex justify-between items-center py-1 border-b border-white/5">
                            <span className="text-slate-400 font-medium">Waktu Sesi</span>
                            <span className="text-right font-bold text-[#9cb4cc] tabular-nums">{data.waktu}</span>
                        </div>
                        <div className="flex justify-between items-center py-1 border-b border-white/5">
                            <span className="text-slate-400 font-medium">Layanan</span>
                            <span className="text-right font-semibold text-white max-w-[200px] truncate">{data.layanan}</span>
                        </div>
                        <div className="flex justify-between items-center pt-2">
                            <span className="text-slate-300 font-bold uppercase text-[11px] font-label">Total Bayar</span>
                            <span className="text-right font-black text-[#9cb4cc] text-base tabular-nums font-headline">{data.total}</span>
                        </div>
                    </div>

                    <p className="text-[11px] text-slate-400 text-center font-body">
                        * Pembayaran tunai atau QRIS dilakukan langsung di kasir studio.
                    </p>

                    {/* Action Close */}
                    <div className="pt-1">
                        <button
                            type="button"
                            onClick={onClose}
                            className="w-full py-2.5 px-4 rounded-xl font-headline font-bold text-xs uppercase tracking-wider text-neutral-900 bg-white hover:bg-slate-100 shadow-md active:scale-95 transition-all cursor-pointer"
                        >
                            Tutup
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
