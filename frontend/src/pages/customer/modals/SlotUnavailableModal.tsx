export default function SlotUnavailableModal({
    isOpen,
    onClose,
    onViewQueue,
    slotTime = '09.30 - 10.15 WIB',
    slotDate = 'Kamis, 27 Oktober 2026',
}) {
    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn"
            onClick={onClose}
        >
            <div
                className="relative w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl border border-white/20 p-5 sm:p-7 text-white shadow-2xl backdrop-blur-xl animate-scaleUp bg-[#1c2432]/98"
                style={{
                    boxShadow: '0 25px 60px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.25)',
                }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Accent Top Rim (Soft Muted Rose Slate) */}
                <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#c97885] to-transparent" />

                {/* Close Button */}
                <button
                    type="button"
                    onClick={onClose}
                    className="absolute top-5 right-5 w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                    <span className="material-symbols-outlined text-lg">close</span>
                </button>

                {/* Header with soft warning badge */}
                <div className="flex items-start gap-4 mb-5">
                    <div className="w-12 h-12 rounded-xl bg-[#28151a] border border-[#c97885]/40 text-[#e08a98] flex items-center justify-center shrink-0 shadow-md">
                        <span className="material-symbols-outlined text-2xl">event_busy</span>
                    </div>
                    <div className="space-y-1 pr-6">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#28151a] border border-[#c97885]/40 text-[#f0c4cb] text-[10px] font-sans font-bold uppercase tracking-wider">
                            <span>Jadwal Penuh</span>
                        </div>
                        <h3 className="font-display font-black text-lg sm:text-xl text-white tracking-wide mt-1 uppercase">
                            Pilihan Tidak Tersedia
                        </h3>
                    </div>
                </div>

                <p className="text-xs sm:text-sm font-sans text-slate-300 leading-relaxed mb-5">
                    Mohon maaf, slot waktu <span className="font-bold text-white">{slotTime}</span> pada tanggal{' '}
                    <span className="font-bold text-white">{slotDate}</span> telah terisi atau layanan yang Anda pilih sedang dalam batas kapasitas maksimal.
                </p>

                {/* Details box */}
                <div className="p-4 rounded-xl bg-[#141b25] border border-white/10 space-y-2.5 text-xs mb-6 font-sans">
                    <div className="flex items-center justify-between pb-2 border-b border-white/10">
                        <span className="text-slate-400 font-medium flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-sm text-[#9cb4cc]">calendar_today</span>
                            Tanggal &amp; Sesi
                        </span>
                        <span className="font-display font-bold text-white">{slotDate} (Sesi 03)</span>
                    </div>
                    <div className="flex items-center justify-between pb-2 border-b border-white/10">
                        <span className="text-slate-400 font-medium flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-sm text-[#9cb4cc]">schedule</span>
                            Waktu Terpilih
                        </span>
                        <span className="font-display font-bold text-[#e08a98] tabular-nums">{slotTime}</span>
                    </div>
                    <div className="flex items-start gap-2 pt-0.5 text-[11px] leading-relaxed text-slate-300">
                        <span className="material-symbols-outlined text-sm text-[#9cb4cc] shrink-0 mt-0.5">info</span>
                        <span>
                            Studio Cukur membatasi kuota antrean aktif per sesi demi menjaga kualitas.
                        </span>
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row items-center gap-3 font-display">
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-full sm:flex-1 py-3 px-4 rounded-xl bg-white hover:bg-slate-100 active:scale-95 text-neutral-900 font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 shadow-xl transition-all cursor-pointer"
                    >
                        <span>Pilih Jadwal Lain</span>
                        <span className="material-symbols-outlined text-base">arrow_forward</span>
                    </button>
                    {onViewQueue && (
                        <button
                            type="button"
                            onClick={() => {
                                onClose();
                                onViewQueue();
                            }}
                            className="w-full sm:w-auto py-3 px-4 rounded-xl bg-[#232d3b] hover:bg-[#2f3d50] active:scale-95 text-slate-200 border border-white/15 text-xs font-semibold tracking-wider uppercase flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                        >
                            <span>Lihat Antrean</span>
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

export { SlotUnavailableModal };
