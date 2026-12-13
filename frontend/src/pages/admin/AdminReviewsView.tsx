import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

interface ReviewItem {
  id: string;
  review_type?: 'layanan' | 'produk' | string;
  rating: number;
  tags: string[];
  komentar: string;
  admin_reply?: string;
  admin_reply_at?: string | null;
  admin_reply_by?: string;
  created_at: string;
  customer_name: string;
  nama_cabang: string | null;
  nama_kapster: string | null;
  treatment: string | null;
}

export default function AdminReviewsView() {
  const { user } = useAuth();
  const canReply = String(user?.role || '').toLowerCase() === 'admin';
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [summary, setSummary] = useState({ total_reviews: 0, average_rating: 0, distribution: {} as Record<string, number> });
  const [branches, setBranches] = useState<Array<{ id: string; nama_cabang: string }>>([]);
  const [barbers, setBarbers] = useState<Array<{ id: string; nama_kapster: string }>>([]);
  const [branchFilter, setBranchFilter] = useState('all');
  const [barberFilter, setBarberFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [savingReply, setSavingReply] = useState(false);
  const [replyError, setReplyError] = useState('');
  const [replyNotice, setReplyNotice] = useState('');

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    try {
      const [revRes, brRes, barRes] = await Promise.all([
        api.get('/reviews', {
          params: {
            ...(branchFilter !== 'all' ? { branch_id: branchFilter } : {}),
            ...(barberFilter !== 'all' ? { barber_id: barberFilter } : {}),
          },
        }),
        api.get('/branches', { params: { all: 'true' } }),
        api.get('/barbers', { params: { all: 'true' } }),
      ]);
      setReviews(Array.isArray(revRes.data?.data) ? revRes.data.data : []);
      if (revRes.data?.summary) setSummary(revRes.data.summary);
      setBranches(Array.isArray(brRes.data?.data) ? brRes.data.data : []);
      setBarbers(Array.isArray(barRes.data?.data) ? barRes.data.data : []);
    } catch {
      setReviews([]);
    } finally {
      setLoading(false);
    }
  }, [branchFilter, barberFilter]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const startReply = (rv: ReviewItem) => {
    setReplyingId(rv.id);
    setReplyText(rv.admin_reply || '');
    setReplyError('');
  };

  const handleSaveReply = async (e: React.FormEvent, reviewId: string) => {
    e.preventDefault();
    const cleanReply = replyText.trim();
    if (!cleanReply) {
      setReplyError('Balasan ulasan tidak boleh kosong.');
      return;
    }
    if (cleanReply.length < 2) {
      setReplyError('Balasan ulasan minimal 2 karakter.');
      return;
    }
    if (cleanReply.length > 500) {
      setReplyError('Balasan ulasan maksimal 500 karakter.');
      return;
    }
    setSavingReply(true);
    setReplyError('');
    try {
      await api.patch(`/reviews/${reviewId}/reply`, { reply: cleanReply });
      setReplyNotice('Balasan ulasan berhasil dikirim.');
      setReplyingId(null);
      setReplyText('');
      await fetchReviews();
    } catch (err: any) {
      setReplyError(err.response?.data?.message || 'Gagal menyimpan balasan ulasan.');
    } finally {
      setSavingReply(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-600">
            KEPUASAN PELANGGAN
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-neutral-900 font-headline">
            RATING &amp; ULASAN
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="h-10 px-3 rounded-xl bg-[#1c2432] border border-white/15 text-white text-xs font-semibold"
          >
            <option value="all">Semua Cabang</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nama_cabang}
              </option>
            ))}
          </select>
          <select
            value={barberFilter}
            onChange={(e) => setBarberFilter(e.target.value)}
            className="h-10 px-3 rounded-xl bg-[#1c2432] border border-white/15 text-white text-xs font-semibold"
          >
            <option value="all">Semua Kapster</option>
            {barbers.map((bar) => (
              <option key={bar.id} value={bar.id}>
                {bar.nama_kapster}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Summary KPI */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="metallic-glass rounded-2xl p-5 bg-[#1c2432]/95 border border-white/15 text-white shadow-xl">
          <span className="text-[10px] font-headline font-bold uppercase tracking-wider text-slate-400">
            RATA-RATA RATING
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-headline font-black text-4xl text-amber-300 tabular-nums">
              {summary.average_rating ? summary.average_rating.toFixed(1) : '0.0'}
            </span>
            <span className="text-sm font-bold text-slate-400">/ 5.0</span>
          </div>
        </div>
        <div className="metallic-glass rounded-2xl p-5 bg-[#1c2432]/95 border border-white/15 text-white shadow-xl">
          <span className="text-[10px] font-headline font-bold uppercase tracking-wider text-slate-400">
            TOTAL ULASAN MASUK
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-headline font-black text-4xl text-white tabular-nums">
              {summary.total_reviews}
            </span>
            <span className="text-xs font-bold text-slate-400 uppercase">Ulasan</span>
          </div>
        </div>
        <div className="metallic-glass rounded-2xl p-5 bg-[#1c2432]/95 border border-white/15 text-white shadow-xl space-y-1.5">
          {[5, 4, 3, 2, 1].map((star) => {
            const cnt = summary.distribution?.[String(star)] ?? 0;
            const pct = summary.total_reviews > 0 ? Math.round((cnt / summary.total_reviews) * 100) : 0;
            return (
              <div key={star} className="flex items-center gap-2 text-[11px]">
                <span className="w-8 font-bold text-amber-300">★ {star}</span>
                <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-amber-400 rounded-full" style={{ width: `${pct}%` }} />
                </div>
                <span className="w-8 text-right text-slate-300 tabular-nums">{cnt}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Reviews List */}
      {replyNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-950/90 border border-emerald-500/40 text-emerald-200 text-xs flex items-center justify-between">
          <span>{replyNotice}</span>
          <button type="button" onClick={() => setReplyNotice('')} className="cursor-pointer">
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}
      <div className="metallic-glass rounded-2xl bg-[#1c2432]/95 border border-white/15 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10">
          <h2 className="font-headline font-black text-sm uppercase tracking-wider text-white">
            DAFTAR ULASAN PELANGGAN
          </h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Memuat ulasan...</div>
        ) : reviews.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-xs">
            Belum ada ulasan untuk filter yang dipilih.
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {reviews.map((rv) => (
              <div key={rv.id} className="p-5 space-y-2.5 text-xs text-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="font-headline font-black text-sm text-white">{rv.customer_name}</span>
                    {rv.nama_cabang ? (
                      <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-semibold text-[#9cb4cc]">
                        {rv.nama_cabang}
                      </span>
                    ) : rv.review_type === 'produk' ? (
                      <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-semibold text-[#9cb4cc]">
                        Pembelian Produk
                      </span>
                    ) : null}
                    {rv.nama_kapster && (
                      <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/30 text-[10px] font-semibold text-sky-200">
                        Kapster: {rv.nama_kapster}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-amber-300 font-bold">
                    {'★'.repeat(rv.rating)}
                    <span className="text-slate-400 ml-1">({rv.rating}/5)</span>
                  </div>
                </div>
                {rv.treatment && (
                  <div className="text-[11px] text-slate-400">
                    {rv.review_type === 'produk' ? 'Produk' : 'Layanan'}: {rv.treatment}
                  </div>
                )}
                {rv.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {rv.tags.map((t) => (
                      <span
                        key={t}
                        className="px-2.5 py-0.5 rounded-full bg-[#121822] border border-white/10 text-[10px] text-slate-300"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}
                {rv.komentar && <p className="text-slate-200 leading-relaxed">&ldquo;{rv.komentar}&rdquo;</p>}

                {rv.admin_reply && replyingId !== rv.id && (
                  <div className="rounded-xl bg-[#121822] border border-[#9cb4cc]/30 p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-headline font-bold uppercase tracking-wider text-[#9cb4cc]">
                      <span>Balasan Studio ({rv.admin_reply_by || 'Admin'})</span>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed">{rv.admin_reply}</p>
                  </div>
                )}

                {canReply && (
                  replyingId === rv.id ? (
                    <form noValidate onSubmit={(e) => handleSaveReply(e, rv.id)} className="pt-2 space-y-2">
                      {replyError && (
                        <div className="p-2 rounded-lg bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-[11px]">
                          {replyError}
                        </div>
                      )}
                      <textarea
                        rows={2}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Tulis balasan studio untuk ulasan ini..."
                        className="w-full rounded-xl bg-[#121822] border border-white/15 p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#9cb4cc]"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingId(null);
                            setReplyError('');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold uppercase cursor-pointer"
                        >
                          Batal
                        </button>
                        <button
                          type="submit"
                          disabled={savingReply}
                          className="px-3.5 py-1.5 rounded-lg bg-[#9cb4cc] hover:bg-[#b0c6dc] text-[#111822] text-[11px] font-headline font-black uppercase cursor-pointer disabled:opacity-50"
                        >
                          {savingReply ? 'Mengirim...' : 'Kirim Balasan'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => startReply(rv)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9cb4cc]/15 hover:bg-[#9cb4cc]/25 border border-[#9cb4cc]/35 text-[#cbd9e6] text-[11px] font-headline font-bold uppercase tracking-wider cursor-pointer transition-colors"
                      >
                        <span className="material-symbols-outlined text-[14px]">reply</span>
                        <span>{rv.admin_reply ? 'Edit Balasan' : 'Balas Ulasan'}</span>
                      </button>
                    </div>
                  )
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

