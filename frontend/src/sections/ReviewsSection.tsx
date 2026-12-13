import { useState, useEffect, useMemo } from 'react';
import api from '../services/api';
import Section from '../components/Section';
import Reveal from '../components/Reveal';
import Footer from '../components/Footer';

interface PublicReview {
  id: string;
  rating: number;
  tags: string[];
  komentar: string;
  admin_reply?: string;
  admin_reply_at?: string | null;
  admin_reply_by?: string;
  created_at?: string;
  customer_name: string;
  branch_id?: string | null;
  review_type?: 'layanan' | 'produk' | string;
  nama_cabang: string | null;
  nama_kapster: string | null;
  treatment: string | null;
}

interface ReviewSummary {
  total_reviews: number;
  average_rating: number;
  distribution: Record<string, number>;
}

export default function ReviewsSection() {
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [summary, setSummary] = useState<ReviewSummary>({
    total_reviews: 0,
    average_rating: 0,
    distribution: {},
  });
  const [modalMode, setModalMode] = useState<'closed' | 'single' | 'all'>('closed');
  const [selectedReview, setSelectedReview] = useState<PublicReview | null>(null);
  const [branchFilter, setBranchFilter] = useState('all');

  useEffect(() => {
    api.get('/reviews')
      .then((res) => {
        setReviews(Array.isArray(res.data?.data) ? res.data.data : []);
        if (res.data?.summary) {
          setSummary({
            total_reviews: Number(res.data.summary.total_reviews || 0),
            average_rating: Number(res.data.summary.average_rating || 0),
            distribution: res.data.summary.distribution || {},
          });
        }
      })
      .catch(() => setReviews([]));
  }, []);

  useEffect(() => {
    if (modalMode === 'closed') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalMode('closed');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalMode]);

  const branchOptions = useMemo(() => {
    const seen = new Map<string, string>();
    reviews.forEach((r) => {
      if (r.nama_cabang) seen.set(r.nama_cabang, r.nama_cabang);
    });
    return Array.from(seen.values());
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    if (branchFilter === 'all') return reviews;
    return reviews.filter((r) => r.nama_cabang === branchFilter);
  }, [reviews, branchFilter]);

  const openSingleReview = (rv: PublicReview) => {
    setSelectedReview(rv);
    setModalMode('single');
  };

  const openAllReviews = () => {
    setSelectedReview(null);
    setModalMode('all');
  };

  const displayAvgStars = summary.average_rating > 0 ? Math.round(summary.average_rating) : 5;

  return (
    <Section id="ulasan" footer={<Footer />}>
      <div className="space-y-4 sm:space-y-6">
        <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="block text-[11px] sm:text-xs font-bold uppercase tracking-widest text-slate-600">
              TESTIMONI PELANGGAN
            </span>
            <h2 className="text-xl sm:text-3xl lg:text-4xl font-extrabold uppercase tracking-tight text-neutral-900">
              RATING &amp; ULASAN
            </h2>
          </div>

          <button
            type="button"
            onClick={openAllReviews}
            className="group self-start sm:self-auto inline-flex items-center gap-2 rounded-full bg-[#161e29]/95 border border-white/20 px-4 py-2 text-xs font-headline font-bold uppercase tracking-wider text-white shadow-md cursor-pointer transition-all duration-300 hover:-translate-y-0.5 hover:scale-[1.03] hover:border-[#9bb7d4]/70 hover:bg-[#1c2635] hover:shadow-[0_12px_28px_rgba(0,0,0,0.4),0_0_22px_rgba(155,183,212,0.32)] active:scale-95 active:border-[#b5cbe2] active:shadow-[0_0_28px_rgba(155,183,212,0.5)]"
          >
            <span className="material-symbols-outlined text-[16px] text-[#9cb4cc]" style={{ fontVariationSettings: "'FILL' 1" }}>
              reviews
            </span>
            <span>Lihat Semua Ulasan</span>
          </button>
        </Reveal>

        {reviews.length === 0 ? (
          <Reveal delay={80}>
            <div className="metallic-glass rounded-2xl p-8 text-center text-slate-300 text-xs sm:text-sm border border-white/15">
              Belum ada ulasan pelanggan yang tercatat. Selesaikan booking Anda untuk memberikan rating pertama!
            </div>
          </Reveal>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
            {reviews.slice(0, 6).map((rv, idx) => (
              <Reveal key={rv.id} delay={idx * 50}>
                <button
                  type="button"
                  onClick={() => openSingleReview(rv)}
                  className="group relative w-full text-left metallic-glass rounded-2xl px-5 py-4 bg-[#161e29]/95 border border-white/15 text-white shadow-xl flex items-center justify-between gap-3 cursor-pointer transition-all duration-300 ease-out hover:-translate-y-1 hover:scale-[1.02] hover:border-[#9bb7d4]/70 hover:bg-[#1c2635] hover:shadow-[0_16px_36px_rgba(0,0,0,0.45),0_0_24px_rgba(155,183,212,0.34)] active:scale-95 active:border-[#b5cbe2] active:shadow-[0_0_34px_rgba(155,183,212,0.6)]"
                >
                  <span className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity duration-300 bg-[radial-gradient(circle_at_right,rgba(155,183,212,0.18)_0%,transparent_70%)]" />
                  <span className="font-headline font-bold text-sm sm:text-base text-white truncate relative z-10">
                    {rv.customer_name}
                  </span>

                  <div className="flex items-center gap-0.5 shrink-0 relative z-10">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const filled = star <= rv.rating;
                      return (
                        <span
                          key={star}
                          className="material-symbols-outlined text-lg sm:text-xl transition-transform duration-300 group-hover:scale-110"
                          style={{
                            color: filled ? '#fbbf24' : '#475569',
                            fontVariationSettings: filled ? "'FILL' 1" : "'FILL' 0",
                            filter: filled ? 'drop-shadow(0 0 6px rgba(251,191,36,0.45))' : 'none',
                          }}
                        >
                          star
                        </span>
                      );
                    })}
                  </div>
                </button>
              </Reveal>
            ))}
          </div>
        )}
      </div>

      {/* Pop-up Rating & Ulasan (Per Nama atau Semua Ulasan) */}
      {modalMode !== 'closed' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn"
          onClick={() => setModalMode('closed')}
        >
          <div
            className="relative w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-2xl bg-[#1c2432]/98 border border-white/20 text-white shadow-2xl overflow-hidden"
            style={{
              boxShadow: '0 25px 60px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.2)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#9bb7d4]/70 to-transparent" />

            {/* Modal Header */}
            <div className="px-5 sm:px-6 py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3 className="font-headline font-black text-base sm:text-lg uppercase tracking-tight text-white">
                  {modalMode === 'single' && selectedReview
                    ? `ULASAN DARI ${selectedReview.customer_name.toUpperCase()}`
                    : 'SEMUA RATING & ULASAN'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalMode('closed')}
                aria-label="Tutup ulasan"
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
              {modalMode === 'single' && selectedReview ? (
                <div className="space-y-4">
                  <div className="rounded-xl bg-[#121822] border border-white/10 p-5 space-y-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                      <div>
                        <div className="font-headline font-black text-base text-white">
                          {selectedReview.customer_name}
                        </div>
                        {selectedReview.treatment && (
                          <div className="text-xs text-slate-400 mt-0.5">{selectedReview.treatment}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <span
                            key={star}
                            className="material-symbols-outlined text-xl"
                            style={{
                              color: star <= selectedReview.rating ? '#fbbf24' : '#475569',
                              fontVariationSettings: star <= selectedReview.rating ? "'FILL' 1" : "'FILL' 0",
                            }}
                          >
                            star
                          </span>
                        ))}
                        <span className="text-slate-300 font-bold ml-1.5">({selectedReview.rating}/5)</span>
                      </div>
                    </div>

                    {selectedReview.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedReview.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2.5 py-1 rounded-full bg-white/10 border border-white/10 text-[11px] text-slate-200"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    <p className="text-sm text-slate-100 leading-relaxed">
                      {selectedReview.komentar
                        ? `“${selectedReview.komentar}”`
                        : 'Pelanggan memberikan rating tanpa komentar tambahan.'}
                    </p>

                    {selectedReview.admin_reply && (
                      <div className="rounded-xl bg-[#18212f] border border-[#9cb4cc]/30 p-3 space-y-1">
                        <span className="block text-[10px] font-headline font-bold uppercase tracking-wider text-[#9cb4cc]">
                          Balasan Studio Cukur
                        </span>
                        <p className="text-xs text-slate-200 leading-relaxed">{selectedReview.admin_reply}</p>
                      </div>
                    )}

                    <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9cb4cc] font-semibold">
                      <span>
                        {selectedReview.review_type === 'produk'
                          ? 'Pembelian Produk'
                          : selectedReview.nama_cabang || 'Studio Pusat'}
                      </span>
                      {selectedReview.nama_kapster && <span>Kapster: {selectedReview.nama_kapster}</span>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={openAllReviews}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#9cb4cc] hover:bg-[#b0c6dc] text-[#111822] text-xs font-headline font-black uppercase tracking-wider cursor-pointer shadow-[0_6px_18px_rgba(155,183,212,0.28)] transition-all hover:scale-[1.02] active:scale-95"
                    >
                      <span className="material-symbols-outlined text-[16px]">reviews</span>
                      <span>Lihat Semua Ulasan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalMode('closed')}
                      className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-headline font-bold uppercase tracking-wider cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Ringkasan Rating & Distribusi */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 rounded-xl bg-[#121822] border border-white/10 p-4">
                    <div className="sm:col-span-5 flex flex-col items-center justify-center text-center sm:border-r sm:border-white/10 sm:pr-4 space-y-1">
                      <div className="font-headline font-black text-4xl text-[#b8cce0] tabular-nums">
                        {summary.average_rating > 0 ? summary.average_rating.toFixed(1) : '0.0'}
                      </div>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <span
                            key={star}
                            className="material-symbols-outlined text-lg"
                            style={{
                              color: star <= displayAvgStars ? '#fbbf24' : '#475569',
                              fontVariationSettings: star <= displayAvgStars ? "'FILL' 1" : "'FILL' 0",
                            }}
                          >
                            star
                          </span>
                        ))}
                      </div>
                      <div className="text-xs text-slate-400 font-semibold">
                        {summary.total_reviews} Ulasan
                      </div>
                    </div>

                    <div className="sm:col-span-7 space-y-1.5 flex flex-col justify-center">
                      {[5, 4, 3, 2, 1].map((star) => {
                        const cnt = summary.distribution?.[String(star)] ?? 0;
                        const pct = summary.total_reviews > 0 ? Math.round((cnt / summary.total_reviews) * 100) : 0;
                        return (
                          <div key={star} className="flex items-center gap-2 text-[11px]">
                            <span className="w-8 font-bold text-[#9cb4cc] shrink-0">★ {star}</span>
                            <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                              <div className="h-full bg-[#9cb4cc] rounded-full transition-all" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="w-8 text-right text-slate-300 tabular-nums">{cnt}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Filter Cabang */}
                  {branchOptions.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setBranchFilter('all')}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-headline font-bold uppercase tracking-wider cursor-pointer border transition-all ${
                          branchFilter === 'all'
                            ? 'bg-white text-neutral-900 border-white'
                            : 'bg-[#121822] text-slate-300 border-white/15 hover:text-white'
                        }`}
                      >
                        Semua Cabang ({reviews.length})
                      </button>
                      {branchOptions.map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => setBranchFilter(name)}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-headline font-bold uppercase tracking-wider cursor-pointer border transition-all ${
                            branchFilter === name
                              ? 'bg-white text-neutral-900 border-white'
                              : 'bg-[#121822] text-slate-300 border-white/15 hover:text-white'
                          }`}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Daftar Ulasan Lengkap */}
                  {filteredReviews.length === 0 ? (
                    <div className="p-8 rounded-xl bg-[#121822] border border-white/10 text-center text-slate-400 text-xs">
                      Belum ada ulasan pelanggan yang tercatat.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredReviews.map((rv) => (
                        <div
                          key={rv.id}
                          className="rounded-xl bg-[#121822] border border-white/10 p-4 space-y-2.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="font-headline font-bold text-sm text-white">{rv.customer_name}</div>
                              {rv.treatment && <div className="text-[11px] text-slate-400">{rv.treatment}</div>}
                            </div>
                            <div className="flex items-center gap-1 text-amber-300 font-bold">
                              {'★'.repeat(rv.rating)}
                              <span className="text-slate-400 text-[11px] ml-1">({rv.rating}/5)</span>
                            </div>
                          </div>

                          {rv.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {rv.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/10 text-[10px] text-slate-200"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}

                          {rv.komentar && (
                            <p className="text-slate-200 leading-relaxed">&ldquo;{rv.komentar}&rdquo;</p>
                          )}

                          {rv.admin_reply && (
                            <div className="rounded-xl bg-[#18212f] border border-[#9cb4cc]/30 p-2.5 space-y-0.5">
                              <span className="block text-[9px] font-headline font-bold uppercase tracking-wider text-[#9cb4cc]">
                                Balasan Studio Cukur
                              </span>
                              <p className="text-[11px] text-slate-200 leading-relaxed">{rv.admin_reply}</p>
                            </div>
                          )}

                          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#9cb4cc] font-semibold">
                            <span>
                              {rv.review_type === 'produk'
                                ? 'Pembelian Produk'
                                : rv.nama_cabang || 'Studio Pusat'}
                            </span>
                            {rv.nama_kapster && <span>Kapster: {rv.nama_kapster}</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </Section>
  );
}
