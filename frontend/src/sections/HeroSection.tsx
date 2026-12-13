import { useState, useEffect, useRef } from 'react'
import api from '../services/api'
import Section from '../components/Section'
import Reveal from '../components/Reveal'
import { PinIcon, ExternalIcon } from '../components/Icons'
import { studio } from '../data/studio'

interface HeroBranch {
    id: string;
    kode_cabang: string;
    nama_cabang: string;
    tipe: string;
    kota: string;
    alamat: string;
    foto_url?: string;
    maps_url?: string;
    jam_buka: string;
    jam_tutup: string;
}

const FALLBACK_BRANCHES: HeroBranch[] = [
    {
        id: 'pusat',
        kode_cabang: 'PST-BYL',
        nama_cabang: 'Studio Cukur Pusat Boyolali',
        tipe: 'Pusat',
        kota: 'Boyolali',
        alamat: studio.alamat,
        foto_url: '/images/branches/pusat-boyolali.jpg',
        maps_url: studio.mapsUrl,
        jam_buka: studio.jamBuka.replace('.', ':'),
        jam_tutup: studio.jamTutup.replace('.', ':'),
    },
]

export default function HeroSection() {
    const [buka, setBuka] = useState<boolean | null>(null)
    const [sedangDilayani, setSedangDilayani] = useState<any>(null)
    const [sisa, setSisa] = useState(0)
    const [branches, setBranches] = useState<HeroBranch[]>(FALLBACK_BRANCHES)
    const [activeIdx, setActiveIdx] = useState(0)

    const dragStartX = useRef<number | null>(null)
    const didSwipe = useRef(false)

    useEffect(() => {
        api.get('/branches')
            .then((res) => {
                const list = Array.isArray(res.data?.data) ? res.data.data : []
                if (list.length > 0) {
                    setBranches(list)
                    setActiveIdx(0)
                }
            })
            .catch(() => {
                // tetap pakai fallback
            })
    }, [])

    const currentBranch = branches[activeIdx] || branches[0] || FALLBACK_BRANCHES[0]
    const currentBranchId = currentBranch?.id && currentBranch.id !== 'pusat' ? currentBranch.id : undefined

    useEffect(() => {
        const fetchLive = () => {
            api.get('/queues/live', {
                params: currentBranchId ? { branch_id: currentBranchId } : undefined,
            })
                .then((res) => {
                    if (typeof res.data?.buka_sekarang === 'boolean') {
                        setBuka(res.data.buka_sekarang)
                    } else if (typeof res.data?.buka === 'boolean') {
                        setBuka(res.data.buka)
                    } else {
                        setBuka(null)
                    }
                    const items = Array.isArray(res.data?.data) ? res.data.data : []
                    const active = items.find((a) => String(a.status).toLowerCase() === 'dilayani')
                    const waiting = items.filter((a) => String(a.status).toLowerCase() === 'menunggu').length
                    if (active) {
                        setSedangDilayani({
                            token: active.nomor || `Q-${active.blok}`,
                            layanan: active.treatment || 'Layanan Studio',
                        })
                    } else {
                        setSedangDilayani(null)
                    }
                    setSisa(waiting)
                })
                .catch(() => {
                    setBuka(null)
                    setSedangDilayani(null)
                    setSisa(0)
                })
        }

        fetchLive()
        const timer = setInterval(fetchLive, 60000)
        return () => clearInterval(timer)
    }, [currentBranchId])

    const goPrev = () => {
        setActiveIdx((prev) => (prev - 1 + branches.length) % branches.length)
    }

    const goNext = () => {
        setActiveIdx((prev) => (prev + 1) % branches.length)
    }

    const handleSwipeStart = (clientX: number) => {
        dragStartX.current = clientX
        didSwipe.current = false
    }

    const handleSwipeEnd = (clientX: number) => {
        if (dragStartX.current === null) return
        const delta = clientX - dragStartX.current
        dragStartX.current = null
        if (Math.abs(delta) > 36 && branches.length > 1) {
            didSwipe.current = true
            if (delta < 0) {
                goNext()
            } else {
                goPrev()
            }
        }
    }

    const jamBukaDisplay = (currentBranch?.jam_buka || studio.jamBuka).replace(':', '.')
    const jamTutupDisplay = (currentBranch?.jam_tutup || studio.jamTutup).replace(':', '.')

    return (
        <Section id="beranda">
            <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12 md:gap-10 lg:gap-12">
                <div className="max-w-2xl md:col-span-7 md:max-w-none space-y-4 sm:space-y-6">
                    <Reveal className="space-y-4 sm:space-y-6 md:space-y-7">
                        {/* Status Lokasi dan Jam Operasional */}
                        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 md:gap-3">
                            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#25303d]/85 backdrop-blur-sm px-3 sm:px-3.5 md:px-4 py-1 md:py-1.5 text-[11px] sm:text-xs md:text-[13px] font-semibold uppercase tracking-wider text-white/90 shadow-sm">
                                <PinIcon className="h-3.5 w-3.5 md:h-4 md:w-4 text-blue-400" />
                                <span>{currentBranch?.kota || studio.kota}</span>
                            </div>
                            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#313f50]/90 backdrop-blur-sm px-3.5 sm:px-4 md:px-4.5 py-1 md:py-1.5 text-[11px] sm:text-xs md:text-[13px] font-semibold tracking-wide text-white shadow-inner">
                                <span className={`live-dot h-2 sm:h-2.5 w-2 sm:w-2.5 rounded-full ${buka ? 'bg-[#499cf5]' : 'bg-slate-400'}`} />
                                <span>
                                    {buka ? 'BUKA' : 'TUTUP'} ({jamBukaDisplay} - {jamTutupDisplay} WIB)
                                </span>
                            </div>
                        </div>

                        {/* Headline */}
                        <div className="space-y-1 sm:space-y-1.5 md:space-y-2">
                            <h1 className="text-3xl sm:text-5xl lg:text-6xl xl:text-[68px] font-black uppercase tracking-tight text-neutral-900 leading-[0.95]">
                                {studio.nama}
                            </h1>
                            <p className="text-xs sm:text-base lg:text-lg font-black uppercase tracking-[0.2em] sm:tracking-[0.25em] text-[#334155]">
                                {studio.tagline}
                            </p>
                        </div>

                        {/* Deskripsi */}
                        <p className="max-w-xl lg:max-w-2xl text-xs sm:text-base lg:text-[17px] leading-relaxed text-slate-800 font-medium">
                            Studio Cukur menghadirkan layanan hairdo secara private di berbagai cabang. Ambil nomor digital Anda dan pantau antrean secara real-time dari mana saja tanpa menunggu lama.
                        </p>

                        {/* Live Status Card */}
                        <div className="metallic-glass w-full max-w-xl lg:max-w-2xl rounded-xl sm:rounded-2xl p-3.5 sm:p-6 lg:p-7 text-white transition-all duration-300 hover:scale-[1.01] hover:border-blue-400/40 hover:shadow-[0_16px_40px_rgba(0,0,0,0.35),0_0_24px_rgba(73,156,245,0.2)] group">
                            <div className="grid grid-cols-12 items-center gap-2 sm:gap-5">
                                <div className="col-span-7 space-y-0.5 sm:space-y-1">
                                    <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs lg:text-[13px] font-semibold uppercase tracking-wider text-slate-300">
                                        <span className="live-dot h-1.5 sm:h-2 w-1.5 sm:w-2 rounded-full bg-blue-400 shadow-[0_0_8px_#60a5fa] animate-pulse" />
                                        <span className="truncate">SEDANG DILAYANI • {currentBranch?.kota || studio.kota}</span>
                                    </div>
                                    <div className="pt-0.5 text-2xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight group-hover:text-blue-300 transition-colors tabular-nums">
                                        {sedangDilayani?.token ?? '—'}
                                    </div>
                                    <div className="text-[11px] sm:text-sm lg:text-[15px] font-medium text-slate-300 truncate">
                                        {sedangDilayani?.layanan ?? 'Belum ada yang dilayani'}
                                    </div>
                                </div>
                                <div className="col-span-1 mx-auto h-10 sm:h-16 lg:h-20 border-r border-white/15" />
                                <div className="col-span-4 flex flex-col justify-center text-right">
                                    <span className="text-[10px] sm:text-xs lg:text-[13px] font-semibold uppercase tracking-wider text-slate-300">
                                        SISA ANTREAN
                                    </span>
                                    <div className="mt-0.5 text-lg sm:text-3xl lg:text-4xl font-bold tracking-tight tabular-nums">{sisa} Orang</div>
                                </div>
                            </div>
                        </div>
                    </Reveal>
                </div>

                {/* Swipeable Carousel Foto Cabang */}
                <div className="flex justify-center md:col-span-5 md:justify-end">
                    <Reveal delay={120} className="w-full max-w-[300px] sm:max-w-[320px] md:max-w-none md:w-auto">
                        <div className="flex flex-col items-center gap-3">
                            <div
                                className="group relative overflow-hidden rounded-2xl border border-white/25 bg-[#18212c]/80 shadow-[0_24px_60px_rgba(0,0,0,0.4)] backdrop-blur-sm transition-all duration-300 hover:border-white/45 hover:shadow-[0_28px_70px_rgba(0,0,0,0.5)] select-none touch-pan-y w-full h-[380px] sm:h-[420px] md:w-auto md:h-[420px] lg:h-[465px] xl:h-[500px] aspect-[9/15]"
                                onTouchStart={(e) => handleSwipeStart(e.touches[0].clientX)}
                                onTouchEnd={(e) => handleSwipeEnd(e.changedTouches[0].clientX)}
                                onMouseDown={(e) => handleSwipeStart(e.clientX)}
                                onMouseUp={(e) => handleSwipeEnd(e.clientX)}
                            >
                                {/* Track Slider */}
                                <div
                                    className="flex h-full w-full transition-transform duration-300 ease-out"
                                    style={{ transform: `translateX(-${activeIdx * 100}%)` }}
                                >
                                    {branches.map((br) => {
                                        const mapsUrl =
                                            br.maps_url ||
                                            (br.alamat
                                                ? `https://maps.google.com/?q=${encodeURIComponent(br.alamat)}`
                                                : studio.mapsUrl)
                                        const photoSrc = br.foto_url || studio.foto || '/foto-studio.jpg'
                                        return (
                                            <a
                                                key={br.id}
                                                href={mapsUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                draggable={false}
                                                onClick={(e) => {
                                                    if (didSwipe.current) {
                                                        e.preventDefault()
                                                        didSwipe.current = false
                                                    }
                                                }}
                                                aria-label={`Buka lokasi ${br.nama_cabang} di Google Maps`}
                                                className="relative block h-full w-full shrink-0 cursor-pointer"
                                            >
                                                <img
                                                    src={photoSrc}
                                                    alt={br.nama_cabang}
                                                    draggable={false}
                                                    className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
                                                />
                                                {/* Scrim gelap agar teks nama cabang selalu terbaca jelas */}
                                                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/40" />

                                                {/* Top Badges */}
                                                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                                                    <span className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-[10px] font-headline font-black uppercase tracking-wider text-white">
                                                        {br.tipe === 'Pusat' ? 'Pusat' : 'Cabang'} • {br.kota}
                                                    </span>
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 text-neutral-900 text-[10px] font-headline font-black uppercase tracking-wider shadow-md">
                                                        <span>Maps</span>
                                                        <ExternalIcon className="h-3 w-3 shrink-0" />
                                                    </span>
                                                </div>

                                                {/* Bottom Nama Cabang Overlay */}
                                                <div className="absolute bottom-0 inset-x-0 p-4 space-y-1 text-left">
                                                    <h2 className="font-headline font-black text-base sm:text-lg text-white leading-tight drop-shadow">
                                                        {br.nama_cabang}
                                                    </h2>
                                                    <p className="text-[11px] text-slate-200 line-clamp-2 leading-snug">
                                                        {br.alamat}
                                                    </p>
                                                    <div className="pt-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#a7c9f8]">
                                                        <PinIcon className="h-3.5 w-3.5 shrink-0" />
                                                        <span>Klik untuk buka Google Maps</span>
                                                    </div>
                                                </div>
                                            </a>
                                        )
                                    })}
                                </div>

                                {/* Panah Navigasi Kiri/Kanan */}
                                {branches.length > 1 && (
                                    <>
                                        <button
                                            type="button"
                                            aria-label="Cabang sebelumnya"
                                            onClick={(e) => {
                                                e.stopPropagation()
                                                goPrev()
                                            }}
                                            className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 border border-white/20 text-white flex items-center justify-center cursor-pointer transition-all active:scale-95"
                                        >
                                            <span className="material-symbols-outlined text-[18px]">chevron_left</span>
                                        </button>
                                        <button
                                            type="button"
                                            aria-label="Cabang berikutnya"
                                            onClick={(e) => {
                                                e.stopPropagation()
                                                goNext()
                                            }}
                                            className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 border border-white/20 text-white flex items-center justify-center cursor-pointer transition-all active:scale-95"
                                        >
                                            <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                                        </button>
                                    </>
                                )}

                                <div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/15" />
                            </div>

                            {/* Indikator Dot & Hint Swipe */}
                            {branches.length > 1 && (
                                <div className="flex items-center gap-2">
                                    {branches.map((br, idx) => (
                                        <button
                                            key={br.id}
                                            type="button"
                                            aria-label={`Pilih ${br.nama_cabang}`}
                                            onClick={() => setActiveIdx(idx)}
                                            className={`h-2 rounded-full transition-all cursor-pointer ${
                                                idx === activeIdx
                                                    ? 'w-6 bg-neutral-900'
                                                    : 'w-2 bg-neutral-900/30 hover:bg-neutral-900/55'
                                            }`}
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                    </Reveal>
                </div>
            </div>
        </Section>
    )
}
