export default function LayananCard({ nama, harga, durasi, deskripsi, compact = false }) {
    return (
        <div
            className={`group relative rounded-lg sm:rounded-xl border border-white/12 bg-[#161e29]/80 backdrop-blur-md shadow-md shadow-black/20 transition-all duration-300 ease-out hover:scale-[1.025] hover:-translate-y-1 hover:border-slate-300/40 hover:bg-[#1c2635] hover:shadow-[0_12px_28px_rgba(0,0,0,0.45),0_0_20px_rgba(155,183,212,0.22)] active:scale-[0.99] cursor-pointer ${compact ? 'p-2 sm:p-3 space-y-1 sm:space-y-1.5' : 'p-2.5 sm:p-4 space-y-1.5 sm:space-y-2.5'
                }`}
        >
            {/* Top specular hairline stroke */}
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent pointer-events-none group-hover:via-white/40 transition-all" />

            {/* Judul layanan + harga */}
            <div className="flex items-start justify-between gap-2">
                <h4
                    className={`font-bold uppercase leading-snug tracking-wide text-white group-hover:text-[#a7c9f8] transition-colors ${compact ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-sm'
                        }`}
                >
                    {nama}
                </h4>
                <span
                    className={`shrink-0 font-black tracking-tight text-blue-400 group-hover:text-blue-300 group-hover:scale-105 transition-all duration-200 tabular-nums ${compact ? 'text-xs sm:text-sm' : 'text-xs sm:text-base'
                        }`}
                >
                    {harga}
                </span>
            </div>

            {/* Deskripsi */}
            {deskripsi && (
                <p
                    className={`leading-relaxed text-slate-300 group-hover:text-slate-200 transition-colors ${compact ? 'text-[10px] sm:text-[11px] line-clamp-2' : 'text-[10px] sm:text-xs'
                        }`}
                >
                    {deskripsi}
                </p>
            )}

            {/* Durasi */}
            <div
                className={`flex items-center justify-between border-t border-white/5 text-slate-400 ${compact ? 'pt-1 sm:pt-1.5 text-[10px] sm:text-[11px]' : 'pt-1 sm:pt-2 text-[10px] sm:text-xs'
                    }`}
            >
                <span className="font-mono text-[9px] sm:text-[10px] uppercase tracking-wider">Durasi:</span>
                <span
                    className={`rounded-full bg-white/10 font-semibold text-slate-200 group-hover:bg-blue-500/25 group-hover:border group-hover:border-blue-400/30 group-hover:text-blue-100 transition-all ${compact ? 'px-2 py-0.5 text-[9px] sm:text-[10px]' : 'px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-[11px]'
                        }`}
                >
                    {durasi}
                </span>
            </div>
        </div>
    )
}
