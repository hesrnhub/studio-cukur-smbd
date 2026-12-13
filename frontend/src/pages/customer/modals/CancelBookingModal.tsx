import { useState } from 'react';
import api from '../../../services/api';

export default function CancelBookingModal({
  isOpen,
  onClose,
  onConfirm,
  ticketId = '',
  ticketCode = '-',
  ticketTime = '-',
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm?: () => void;
  ticketId?: string;
  ticketCode?: string;
  ticketTime?: string;
  ticketDate?: string;
}) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [isTooLate, setIsTooLate] = useState(false);
  const [tooLateMsg, setTooLateMsg] = useState('');

  if (!isOpen) return null;

  const handleConfirm = async () => {
    if (!ticketId) {
      setError('ID antrean tidak ditemukan.');
      return;
    }
    setIsProcessing(true);
    setError('');
    try {
      await api.delete(`/queues/${ticketId}`);
      setIsProcessing(false);
      if (onConfirm) onConfirm();
      onClose();
    } catch (err: any) {
      setIsProcessing(false);
      const code = err.response?.data?.code;
      const msg = err.response?.data?.message || 'Gagal membatalkan antrean.';
      if (code === 'TOO_LATE') {
        setIsTooLate(true);
        setTooLateMsg(msg);
        return;
      }
      setError(msg);
    }
  };

  const handleClose = () => {
    if (isProcessing) return;
    setError('');
    setIsTooLate(false);
    setTooLateMsg('');
    setIsProcessing(false);
    onClose();
  };

  const formattedTime = ticketTime && ticketTime.toLowerCase().includes('wib')
    ? ticketTime
    : `${ticketTime} WIB`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md transition-opacity duration-300"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-[420px] max-h-[92dvh] overflow-y-auto rounded-2xl bg-[#1c2432]/98 border border-white/20 shadow-2xl p-5 sm:p-7 flex flex-col items-center text-center animate-scaleUp"
        style={{
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.25)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#c97885] to-transparent" />
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors p-1 cursor-pointer"
          aria-label="Tutup Dialog"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>

        {!isTooLate && (
          <div className="w-14 h-14 rounded-2xl bg-[#28151a] border border-[#c97885]/40 flex items-center justify-center mb-4 text-[#e08a98] shadow-md">
            <span className="material-symbols-outlined text-[28px]">warning</span>
          </div>
        )}

        {isTooLate ? (
          <>
            <span className="mb-2 inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#28151a] border border-[#c97885]/40 text-[#f0c4cb] text-[10px] font-headline font-bold uppercase tracking-wider">
              PEMBATALAN DITUTUP
            </span>
            <h3 className="font-headline font-black text-base sm:text-lg text-white uppercase tracking-wide">
              GAGAL BATALKAN BOOKING
            </h3>
            <p className="font-body text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
              {tooLateMsg || (
                <>
                  Mohon maaf, antrean {ticketCode} pada pukul {formattedTime} sudah tidak bisa dibatalkan.
                </>
              )}
            </p>
            <div className="mt-4 w-full p-3 rounded-xl bg-[#141b25] border border-white/10 text-[11px] text-slate-300 flex items-start gap-2 text-left">
              <span className="material-symbols-outlined text-sm text-[#9cb4cc] shrink-0 mt-0.5">info</span>
              <span>
                Pembatalan hanya dapat dilakukan sebelum blok waktu pelayanan Anda dimulai.
              </span>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="mt-6 w-full h-11 rounded-xl bg-white hover:bg-slate-100 text-neutral-900 text-xs font-headline font-black uppercase tracking-wider shadow-lg transition-all cursor-pointer"
            >
              MENGERTI
            </button>
          </>
        ) : (
          <>
            <h3 className="font-headline font-black text-base sm:text-lg text-white uppercase tracking-wide">
              BATALKAN ANTREAN?
            </h3>
            <p className="font-body font-normal text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
              Apakah Anda yakin ingin membatalkan antrean {ticketCode} pada pukul {formattedTime}? Slot waktu ini akan dilepaskan untuk pelanggan lain.
            </p>

            {error && (
              <div className="mt-3 w-full p-2.5 rounded-lg bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs">
                {error}
              </div>
            )}

            <div className="w-full grid grid-cols-2 gap-3 mt-6">
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleClose}
                className="h-11 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-headline font-bold uppercase tracking-wider text-slate-200 transition-all cursor-pointer disabled:opacity-50"
              >
                TIDAK, KEMBALI
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleConfirm}
                className="h-11 rounded-xl bg-[#9e3546] hover:bg-[#b03f52] border border-[#c97885]/40 text-white text-xs font-headline font-black uppercase tracking-wider shadow-lg transition-all cursor-pointer disabled:opacity-50"
              >
                {isProcessing ? 'MEMPROSES...' : 'YA, BATALKAN'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
