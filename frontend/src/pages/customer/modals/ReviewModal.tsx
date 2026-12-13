import { useState, useEffect } from 'react';
import api from '../../../services/api';

const SERVICE_TAGS = [
  'Pelayanan Ramah',
  'Potongan Presisi',
  'Tempat Bersih & Nyaman',
  'Tepat Waktu',
  'Hasil Sesuai Request',
  'Hairwash Segar',
];

const PRODUCT_TAGS = [
  'Kualitas Bagus',
  'Original & Segel',
  'Wangi Tahan Lama',
  'Mudah Diaplikasikan',
  'Packaging Rapi',
  'Sesuai Ekspektasi',
];

interface ReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookingId?: string;
  reviewType?: 'layanan' | 'produk';
  ticketCode?: string;
  serviceName?: string;
  branchName?: string;
  barberName?: string;
  onSubmitSuccess?: (reviewData?: any) => void;
}

export default function ReviewModal({
  isOpen,
  onClose,
  bookingId = '',
  reviewType = 'layanan',
  ticketCode = 'A-014',
  onSubmitSuccess,
}: ReviewModalProps) {
  const isProduct = reviewType === 'produk';
  const quickTags = isProduct ? PRODUCT_TAGS : SERVICE_TAGS;
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [selectedTags, setSelectedTags] = useState<string[]>(quickTags.slice(0, 2));
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const defaults = (reviewType === 'produk' ? PRODUCT_TAGS : SERVICE_TAGS).slice(0, 2);
    setRating(5);
    setHoverRating(0);
    setSelectedTags(defaults);
    setComment('');
    setError('');
    setIsSubmitted(false);
  }, [isOpen, bookingId, reviewType]);

  if (!isOpen) return null;

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!bookingId) {
      setError(isProduct ? 'ID pesanan produk tidak ditemukan.' : 'ID booking tidak ditemukan.');
      return;
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      setError('Pilih rating bintang antara 1 sampai 5.');
      return;
    }
    if (comment.trim().length > 500) {
      setError('Komentar ulasan maksimal 500 karakter.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = isProduct
        ? { order_id: bookingId, rating, tags: selectedTags, komentar: comment.trim() }
        : { booking_id: bookingId, rating, tags: selectedTags, komentar: comment.trim() };
      const res = await api.post('/reviews', payload);
      setSubmitting(false);
      setIsSubmitted(true);
      setTimeout(() => {
        setIsSubmitted(false);
        setComment('');
        if (onSubmitSuccess) onSubmitSuccess(res.data?.data);
        onClose();
      }, 1100);
    } catch (err: any) {
      setSubmitting(false);
      setError(err.response?.data?.message || 'Gagal mengirim ulasan. Silakan coba lagi.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[440px] max-h-[92dvh] overflow-y-auto rounded-2xl border border-white/20 p-5 sm:p-7 text-white shadow-2xl backdrop-blur-xl animate-scaleUp bg-[#1c2432]/98"
        style={{
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.25)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Rim */}
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#7b92ad] to-transparent" />

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
          aria-label="Tutup Dialog"
        >
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>

        {isSubmitted ? (
          <div className="py-8 flex flex-col items-center text-center space-y-3">
            <div className="w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-400 flex items-center justify-center animate-bounce">
              <span className="material-symbols-outlined text-3xl">check</span>
            </div>
            <h3 className="font-headline font-black text-lg text-white uppercase">
              Terima Kasih Atas Ulasan Anda!
            </h3>
            <p className="font-body text-xs text-slate-300 max-w-xs">
              Ulasan Anda sangat berharga bagi peningkatan kualitas layanan Studio Cukur Boyolali.
            </p>
          </div>
        ) : (
          <form noValidate onSubmit={handleSubmit} className="space-y-4">
            {/* Header */}
            <div>
              <h3 className="font-headline font-black text-base sm:text-lg text-white uppercase tracking-tight">
                {isProduct ? 'Beri Ulasan Produk' : 'Beri Ulasan Layanan'}
              </h3>
              <p className="font-body text-xs text-slate-300">
                {isProduct ? `Order #${ticketCode}` : `Tiket #${ticketCode}`}
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs">
                {error}
              </div>
            )}

            {/* Star Rating */}
            <div className="p-3.5 rounded-xl bg-[#141b25] border border-white/10 flex flex-col items-center justify-center space-y-1.5 shadow-inner">
              <span className="font-label text-[10px] uppercase font-bold tracking-widest text-slate-400">
                Nilai Kepuasan Anda
              </span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => {
                  const isFilled = (hoverRating || rating) >= star;
                  return (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => setRating(star)}
                      className="p-1 text-2xl sm:text-3xl transition-transform hover:scale-110 active:scale-95 cursor-pointer focus:outline-none"
                    >
                      <span
                        className="material-symbols-outlined"
                        style={{
                          color: isFilled ? '#fbbf24' : '#4b5563',
                          fontVariationSettings: isFilled ? "'FILL' 1" : "'FILL' 0",
                        }}
                      >
                        star
                      </span>
                    </button>
                  );
                })}
              </div>
              <span className="text-xs font-headline font-bold text-[#9cb4cc]">
                {rating === 5 && 'Sangat Memuaskan'}
                {rating === 4 && 'Memuaskan'}
                {rating === 3 && 'Cukup Baik'}
                {rating === 2 && 'Kurang Memuaskan'}
                {rating === 1 && 'Perlu Evaluasi'}
              </span>
            </div>

            {/* Quick Tags */}
            <div className="space-y-1.5">
              <label className="font-label text-[11px] uppercase font-bold tracking-wider text-slate-300">
                {isProduct ? 'Poin Plus Produk:' : 'Poin Plus Layanan:'}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {quickTags.map((tag) => {
                  const isSelected = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className={`text-[11px] font-body px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#50667f]/30 border-[#7b92ad]/50 text-[#9cb4cc] font-bold'
                          : 'bg-[#141b25] border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Comment Textarea */}
            <div className="space-y-1.5">
              <label className="font-label text-[11px] uppercase font-bold tracking-wider text-slate-300">
                Komentar / Masukan (Opsional):
              </label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={3}
                placeholder={
                  isProduct
                    ? 'Ceritakan pengalaman Anda menggunakan produk ini...'
                    : 'Ceritakan pengalaman Anda, hasil cukuran, atau keramahan barber...'
                }
                className="w-full rounded-xl bg-[#141b25] border border-white/10 p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#7b92ad] transition-colors resize-none"
              />
            </div>

            {/* Actions */}
            <div className="grid grid-cols-2 gap-3 pt-2 font-headline">
              <button
                type="button"
                onClick={onClose}
                className="py-2.5 px-4 rounded-xl bg-[#232d3b] hover:bg-[#2f3d50] text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer active:scale-95"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-neutral-900 text-xs font-bold uppercase tracking-wider transition-all shadow-md cursor-pointer active:scale-95 disabled:opacity-50"
              >
                {submitting ? 'Mengirim...' : 'Kirim Ulasan'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export { ReviewModal };
