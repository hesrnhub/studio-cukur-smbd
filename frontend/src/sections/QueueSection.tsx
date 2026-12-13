import { useState, useEffect } from 'react'
import api from '../services/api'
import Section from '../components/Section'
import Reveal from '../components/Reveal'
import { getEmptyQueueCopy } from '../lib/jam'

const badge = {
    dilayani: ['SEDANG DILAYANI', 'bg-white font-extrabold text-neutral-900 shadow-sm'],
    menunggu: ['MENUNGGU', 'border border-white/10 bg-[#3d4b5c] font-semibold text-slate-200'],
    skip: ['DILEWATI', 'border border-white/10 font-semibold text-slate-400'],
    selesai: ['SELESAI', 'border border-white/10 bg-emerald-700/80 font-semibold text-emerald-100'],
    batal: ['BATAL', 'border border-[#c97885]/40 bg-[#9e3546]/25 font-semibold text-[#f0c4cb]'],
}

export default function QueueSection({ onBookingClick }) {
    const [queueList, setQueueList] = useState<any[]>([])
    const [branches, setBranches] = useState<Array<{ id: string; nama_cabang: string }>>([])
    const [selectedBranchId, setSelectedBranchId] = useState('')
    const [isLive, setIsLive] = useState(false)
    const [bukaHariIni, setBukaHariIni] = useState<boolean | null>(null)
    const [alasanTutup, setAlasanTutup] = useState<string | null>(null)

    useEffect(() => {
        api.get('/branches')
            .then((res) => {
                const list = Array.isArray(res.data?.data) ? res.data.data : []
                setBranches(list)
                if (list.length > 0) setSelectedBranchId((prev) => prev || list[0].id)
            })
            .catch(() => setBranches([]))
    }, [])

    useEffect(() => {
        let isMounted = true

        const fetchLiveQueue = async () => {
            try {
                const res = await api.get('/queues/live', {
                    params: selectedBranchId ? { branch_id: selectedBranchId } : undefined,
                })
                if (!isMounted) return
                const items = Array.isArray(res.data?.data) ? res.data.data : []
                const mapped = items.map((q) => ({
                    token: q.nomor || `Q-${q.blok}`,
                    nama: q.nama || 'Pelanggan',
                    layanan: q.treatment || 'Layanan Studio',
                    kapster: q.nama_kapster || null,
                    status: String(q.status || 'menunggu').toLowerCase(),
                }))
                setQueueList(mapped)
                setBukaHariIni(typeof res.data?.buka === 'boolean' ? res.data.buka : null)
                setAlasanTutup(res.data?.alasan_tutup || null)
                setIsLive(true)
            } catch {
                if (isMounted) {
                    setQueueList([])
                    setBukaHariIni(null)
                    setAlasanTutup(null)
                    setIsLive(false)
                }
            }
        }

        fetchLiveQueue()
        const interval = setInterval(fetchLiveQueue, 10000)
        return () => {
            isMounted = false
            clearInterval(interval)
        }
    }, [selectedBranchId])

    const emptyCopy = getEmptyQueueCopy({
        buka: bukaHariIni,
        alasanTutup,
        isToday: true,
        audience: 'customer',
    })

    return (
        <Section id="antrean">
            <div className="space-y-3 sm:space-y-4 lg:space-y-6">
                <Reveal className="flex flex-col justify-between gap-2.5 sm:gap-3 sm:flex-row sm:items-end">
                    <div>
                        <span className="block text-[11px] sm:text-xs lg:text-sm font-bold uppercase tracking-widest text-slate-600">
                            ANTREAN REAL-TIME
                        </span>
                        <h2 className="text-xl sm:text-3xl lg:text-4xl xl:text-[42px] font-extrabold uppercase tracking-tight text-neutral-900">
                            DAFTAR ANTREAN HARI INI
                        </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                        {branches.length > 0 && (
                            <select
                                value={selectedBranchId}
                                onChange={(e) => setSelectedBranchId(e.target.value)}
                                aria-label="Pilih cabang live antrean"
                                className="rounded-full bg-[#161e29]/90 border border-white/15 px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-white shadow-md"
                            >
                                {branches.map((br) => (
                                    <option key={br.id} value={br.id}>{br.nama_cabang}</option>
                                ))}
                            </select>
                        )}
                        <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full bg-[#161e29]/90 backdrop-blur-sm border border-white/15 px-3 sm:px-3.5 lg:px-4.5 py-1 sm:py-1.5 lg:py-2 text-[11px] sm:text-xs lg:text-[13px] font-semibold tracking-wider text-white shadow-md">
                            <span className="live-dot h-2 w-2 rounded-full bg-blue-400" />
                            <span>{isLive ? 'LIVE ANTREAN AKTIF' : 'UPDATE OTOMATIS AKTIF'}</span>
                        </div>
                    </div>
                </Reveal>

                <Reveal delay={100}>
                    {/* Kanvas antrean dengan ukuran proporsional */}
                    <div className="metallic-glass relative flex h-[320px] sm:h-[380px] lg:h-[430px] xl:h-[470px] flex-col overflow-hidden rounded-xl sm:rounded-2xl border border-white/15 shadow-xl transition-all duration-300 hover:border-blue-400/30 hover:shadow-[0_16px_40px_rgba(0,0,0,0.4),0_0_24px_rgba(73,156,245,0.15)]">
                        {/* Specular hairline highlight */}
                        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

                        {/* Scrollable table viewport dengan custom scrollbar */}
                        <div className="custom-scrollbar w-full flex-1 overflow-x-auto overflow-y-auto">
                            <table className="w-full border-collapse text-left text-xs sm:text-sm lg:text-[15px]">
                                <thead className="sticky top-0 z-10 border-b border-white/10 bg-[#161e29]/95 text-[10px] sm:text-[11px] lg:text-xs font-bold uppercase tracking-wider text-slate-200 backdrop-blur-md shadow-sm">
                                    <tr>
                                        <th className="px-3.5 sm:px-6 lg:px-7 py-2.5 sm:py-3.5 lg:py-4" scope="col">NO. TOKEN</th>
                                        <th className="px-3.5 sm:px-6 lg:px-7 py-2.5 sm:py-3.5 lg:py-4" scope="col">NAMA PELANGGAN</th>
                                        <th className="px-3.5 sm:px-6 lg:px-7 py-2.5 sm:py-3.5 lg:py-4" scope="col">LAYANAN</th>
                                        <th className="px-3.5 sm:px-6 lg:px-7 py-2.5 sm:py-3.5 lg:py-4" scope="col">STATUS</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5 text-slate-200">
                                    {queueList.length === 0 ? (
                                        <tr>
                                            <td colSpan={4} className="h-[240px] sm:h-[280px] lg:h-[340px] xl:h-[390px] p-0 text-center">
                                                <div className="flex h-full flex-col items-center justify-center py-6 sm:py-8 text-slate-400">
                                                    <div className="mb-2.5 sm:mb-3 lg:mb-4 flex h-12 w-12 sm:h-14 sm:w-14 lg:h-16 lg:w-16 items-center justify-center rounded-xl sm:rounded-2xl border border-white/10 bg-white/5 text-slate-300 shadow-inner">
                                                        <span className="material-symbols-outlined text-2xl sm:text-3xl lg:text-4xl">
                                                            {emptyCopy.isOpenDate ? 'event_seat' : 'event_busy'}
                                                        </span>
                                                    </div>
                                                    <span className="font-display text-sm sm:text-base lg:text-lg font-bold uppercase tracking-wider text-white">
                                                        {emptyCopy.title}
                                                    </span>
                                                    <p className="mt-1 lg:mt-1.5 max-w-sm lg:max-w-md px-4 text-[11px] sm:text-xs lg:text-sm leading-relaxed text-slate-400">
                                                        {emptyCopy.description}
                                                    </p>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : (
                                        queueList.map((a) => {
                                            const [label, kelas] = badge[a.status] ?? badge.menunggu
                                            return (
                                                <tr
                                                    key={a.token}
                                                    className={`transition-all duration-200 hover:bg-white/[0.08] hover:border-l-4 hover:border-l-blue-400 group cursor-default ${a.status === 'dilayani' ? 'bg-white/[0.04]' : ''}`}
                                                >
                                                    <td className="px-3.5 sm:px-6 lg:px-7 py-2.5 sm:py-3.5 lg:py-4 text-sm sm:text-base lg:text-lg font-bold tracking-wide text-white group-hover:text-blue-300 transition-colors tabular-nums">{a.token}</td>
                                                    <td className="px-3.5 sm:px-6 lg:px-7 py-2.5 sm:py-3.5 lg:py-4 text-xs sm:text-sm lg:text-[15px] font-medium text-white">{a.nama}</td>
                                                    <td className="px-3.5 sm:px-6 lg:px-7 py-2.5 sm:py-3.5 lg:py-4 text-xs sm:text-sm lg:text-[15px] text-slate-300">
                                                        <div>{a.layanan}</div>
                                                        {a.kapster && <div className="text-[10px] text-[#9cb4cc]">Kapster: {a.kapster}</div>}
                                                    </td>
                                                    <td className="px-3.5 sm:px-6 lg:px-7 py-2.5 sm:py-3.5 lg:py-4">
                                                        <span className={`inline-block rounded px-2 sm:px-3 py-0.5 sm:py-1 text-[10px] sm:text-[11px] lg:text-xs uppercase tracking-wider shadow-sm group-hover:scale-105 transition-transform ${kelas}`}>
                                                            {label}
                                                        </span>
                                                    </td>
                                                </tr>
                                            )
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </Reveal>

                {/* Tombol Aksi: Booking Sekarang (RATA KANAN) */}
                <Reveal delay={150}>
                    <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-1">
                        {/* Booking Sekarang diselaraskan ke color palette dark metallic glass & aksen studio */}
                        <button
                            type="button"
                            onClick={onBookingClick}
                            className="inline-flex w-full sm:w-auto items-center justify-center gap-2.5 rounded-full px-6 lg:px-7 py-2.5 lg:py-3 text-xs lg:text-[13px] font-bold uppercase tracking-widest text-white border border-white/20 bg-[#18212c]/95 hover:bg-[#202b3a] hover:border-blue-400/50 shadow-md hover:shadow-[0_4px_20px_rgba(73,156,245,0.3)] hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer"
                        >
                            <span className="material-symbols-outlined text-[17px] lg:text-[19px] text-[#a7c9f8]">calendar_month</span>
                            <span>Booking Sekarang</span>
                            <span className="material-symbols-outlined text-[16px] lg:text-[18px] text-[#a7c9f8]">arrow_forward</span>
                        </button>
                    </div>
                </Reveal>
            </div>
        </Section>
    )
}
