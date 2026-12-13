import { useState, useEffect } from 'react';
import api from '../services/api';

export default function ResetPasswordPage({ onNavigate }) {
    const [initialParams] = useState(() => {
        const params = new URLSearchParams(window.location.search);
        return {
            token: (params.get('token') || '').trim(),
            tipe: (params.get('tipe') || '').trim(),
        };
    });
    const [token] = useState(initialParams.token);
    const [tipe] = useState(initialParams.tipe);
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showNew, setShowNew] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [errorBanner, setErrorBanner] = useState(() =>
        initialParams.token ? '' : 'Token tidak ditemukan. Silakan buka tautan resmi dari email Anda.'
    );
    const [success, setSuccess] = useState(false);
    const [loading, setLoading] = useState(false);

    // Bersihkan query string token dari URL setelah dibaca (aman untuk React StrictMode)
    useEffect(() => {
        if (initialParams.token || initialParams.tipe) {
            window.history.replaceState({}, document.title, window.location.pathname);
        }
    }, [initialParams.token, initialParams.tipe]);

    const isInvitation = tipe === 'undangan';

    // Indikator kekuatan sandi
    const getStrength = (pwd: string) => {
        if (!pwd) return null;
        if (pwd.length < 8) return { label: 'Kurang Kuat (<8)', color: 'text-[#e08a98]' };
        const hasLetters = /[a-zA-Z]/.test(pwd);
        const hasNumbers = /[0-9]/.test(pwd);
        if (hasLetters && hasNumbers) return { label: 'Sempurna', color: 'text-emerald-400' };
        return { label: 'Cukup', color: 'text-yellow-400' };
    };

    const strength = getStrength(newPassword);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorBanner('');

        if (!token) {
            setErrorBanner('Token tidak valid atau sudah kadaluarsa.');
            return;
        }

        if (newPassword.length < 8) {
            setErrorBanner('Password minimal 8 karakter.');
            return;
        }

        if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
            setErrorBanner('Password harus mengandung kombinasi huruf dan angka.');
            return;
        }

        if (newPassword !== confirmPassword) {
            setErrorBanner('Konfirmasi password tidak cocok. Silakan periksa kembali.');
            return;
        }

        setLoading(true);
        try {
            await api.post('/auth/reset-password', {
                token,
                password: newPassword,
                confirmPassword,
            });
            setLoading(false);
            setSuccess(true);
            setTimeout(() => {
                onNavigate('login');
            }, 1500);
        } catch (err: any) {
            setLoading(false);
            const msg = err.response?.data?.message || 'Gagal memperbarui password. Token mungkin tidak valid atau sudah kedaluwarsa.';
            setErrorBanner(msg);
        }
    };

    return (
        <div
            className="relative min-h-screen overflow-x-hidden font-sans text-white flex flex-col justify-between"
            style={{
                backgroundImage: `
                    linear-gradient(180deg, 
                        rgba(225, 230, 238, 0.45) 0%, 
                        rgba(168, 175, 185, 0.35) 30%, 
                        rgba(88, 96, 107, 0.58) 65%, 
                        rgba(22, 27, 34, 0.92) 100%
                    ),
                    url('/metallic-bg.jpg')
                `,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                backgroundAttachment: 'fixed',
                backgroundColor: '#525964',
            }}
        >
            {/* Background specular reflections */}
            <div className="fixed inset-0 pointer-events-none z-0 bg-[radial-gradient(ellipse_90%_45%_at_50%_0%,rgba(255,255,255,0.45)_0%,transparent_65%),radial-gradient(ellipse_70%_40%_at_50%_50%,rgba(255,255,255,0.12)_0%,transparent_60%)]" />

            {/* Header: Seragam dengan Navbar Homescreen */}
            <header className="fixed top-0 w-full z-50 bg-[#18212c]/90 backdrop-blur-md border-b border-white/10 shadow-[0_4px_20px_rgba(0,0,0,0.25)]">
                <div className="h-16 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
                    <button
                        type="button"
                        onClick={() => onNavigate('home')}
                        className="group flex items-center"
                    >
                        <div className="rounded-sm border-[2.5px] border-white px-2 py-0.5 text-center tracking-tighter text-white transition-colors duration-200 group-hover:bg-white group-hover:text-neutral-900">
                            <div className="font-display text-[13px] font-black leading-none">STUDIO</div>
                            <div className="font-display text-[13px] font-black leading-none">CUKUR</div>
                        </div>
                    </button>

                    <button
                        onClick={() => onNavigate('login')}
                        type="button"
                        className="metallic-glass inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wider text-slate-200 hover:text-white transition-all cursor-pointer"
                    >
                        <span className="material-symbols-outlined text-[15px]">arrow_back</span>
                        <span>Kembali ke Login</span>
                    </button>
                </div>
            </header>

            {/* Main Container */}
            <main className="relative z-10 w-full pt-20 min-h-screen flex items-center justify-center px-4 py-8">
                <div className="w-full max-w-[390px] bg-[#161e29]/90 backdrop-blur-2xl rounded-2xl border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.5),inset_0_1px_0_0_rgba(255,255,255,0.2)] p-6 sm:p-7">
                    <div className="flex flex-col items-center text-center mb-5">
                        <div className="w-11 h-11 rounded-lg bg-[#25303d] flex items-center justify-center mb-2.5 shadow-inner">
                            <span className="material-symbols-outlined text-white text-xl">
                                {isInvitation ? 'admin_panel_settings' : 'lock_reset'}
                            </span>
                        </div>
                        <h1 className="font-display font-black text-xl tracking-tight text-white uppercase">
                            {isInvitation ? 'AKTIVASI AKUN ADMIN' : 'STUDIO CUKUR'}
                        </h1>
                        <p className="text-[11px] text-slate-300 mt-0.5">
                            {isInvitation
                                ? 'Buat password baru untuk mengaktifkan akun admin Anda.'
                                : 'Privat room hairmaker by emha.fahmifu.'}
                        </p>
                    </div>

                    {/* Banner Error Validasi */}
                    {errorBanner && (
                        <div className="mb-4 p-3 rounded-lg border border-[#c97885]/40 bg-[#28151a]/95 flex items-center gap-2 text-[#f0c4cb] text-xs backdrop-blur-sm animate-fadeIn">
                            <span className="material-symbols-outlined text-[18px] shrink-0 text-[#e08a98]">error</span>
                            <div>
                                <span className="font-semibold uppercase tracking-wide block text-[10px]">Validasi Gagal</span>
                                <p className="leading-snug">{errorBanner}</p>
                            </div>
                        </div>
                    )}

                    {/* Banner Sukses */}
                    {success && (
                        <div className="mb-4 p-3 rounded-lg border border-emerald-500/40 bg-emerald-950/80 flex items-center gap-2 text-emerald-300 text-xs animate-fadeIn">
                            <span className="material-symbols-outlined text-[18px]">check_circle</span>
                            <span>
                                {isInvitation
                                    ? 'Akun admin berhasil diaktifkan! Mengalihkan ke login...'
                                    : 'Password berhasil diperbarui! Mengalihkan ke login...'}
                            </span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3.5">
                        {/* Field: Password Baru */}
                        <div className="flex flex-col gap-1">
                            <div className="flex justify-between items-center text-[11px] uppercase tracking-wider text-slate-300 font-bold">
                                <span>Password Baru</span>
                                {strength && (
                                    <span className={`text-[10px] uppercase font-bold tracking-widest ${strength.color}`}>
                                        {strength.label}
                                    </span>
                                )}
                            </div>
                            <div className="relative flex items-center">
                                <span className="material-symbols-outlined absolute left-3 text-slate-400 text-[17px]">lock</span>
                                <input
                                    type={showNew ? 'text' : 'password'}
                                    required
                                    value={newPassword}
                                    onChange={(e) => {
                                        setNewPassword(e.target.value);
                                        if (errorBanner) setErrorBanner('');
                                    }}
                                    placeholder=" Minimal 8 karakter"
                                    className="w-full h-10 bg-[#0f141c]/90 text-white text-xs sm:text-sm pl-9 pr-10 rounded-lg border border-white/10 focus:border-white/30 focus:outline-none transition-colors"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowNew(!showNew)}
                                    className="absolute right-3 text-slate-400 hover:text-white cursor-pointer"
                                >
                                    <span className="material-symbols-outlined text-[17px]">
                                        {showNew ? 'visibility_off' : 'visibility'}
                                    </span>
                                </button>
                            </div>
                        </div>

                        {/* Field: Konfirmasi Password Baru */}
                        <div className="flex flex-col gap-1">
                            <div className="flex justify-between items-center text-[11px] uppercase tracking-wider text-slate-300 font-bold">
                                <span>Konfirmasi Password Baru</span>
                                {confirmPassword && (
                                    <span
                                        className={`text-[10px] font-bold uppercase tracking-widest ${newPassword === confirmPassword ? 'text-emerald-400' : 'text-[#e08a98]'
                                            }`}
                                    >
                                        {newPassword === confirmPassword ? 'COCOK' : 'TIDAK COCOK'}
                                    </span>
                                )}
                            </div>
                            <div className="relative flex items-center">
                                <span className="material-symbols-outlined absolute left-3 text-slate-400 text-[17px]">lock</span>
                                <input
                                    type={showConfirm ? 'text' : 'password'}
                                    required
                                    value={confirmPassword}
                                    onChange={(e) => {
                                        setConfirmPassword(e.target.value);
                                        if (errorBanner) setErrorBanner('');
                                    }}
                                    placeholder=" Ulangi password baru"
                                    className="w-full h-10 bg-[#0f141c]/90 text-white text-xs sm:text-sm pl-9 pr-10 rounded-lg border border-white/10 focus:border-white/30 focus:outline-none transition-colors"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowConfirm(!showConfirm)}
                                    className="absolute right-3 text-slate-400 hover:text-white cursor-pointer"
                                >
                                    <span className="material-symbols-outlined text-[17px]">
                                        {showConfirm ? 'visibility_off' : 'visibility'}
                                    </span>
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading || success || !token}
                            className="mt-1 w-full h-11 bg-white hover:bg-slate-100 text-neutral-900 font-bold text-xs uppercase tracking-wider rounded-lg shadow-md active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                        >
                            <span>{loading ? 'Menyimpan...' : isInvitation ? 'AKTIFKAN AKUN' : 'SIMPAN PASSWORD BARU'}</span>
                        </button>
                    </form>
                </div>
            </main>
        </div>
    );
}
