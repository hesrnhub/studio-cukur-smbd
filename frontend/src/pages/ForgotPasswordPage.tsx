import { useState, useRef } from 'react';
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile';
import api from '../services/api';

export default function ForgotPasswordPage({ onNavigate }) {
    const [email, setEmail] = useState('');
    const [isSent, setIsSent] = useState(false);
    const [error, setError] = useState('');
    const [turnstileToken, setTurnstileToken] = useState('');
    const [loading, setLoading] = useState(false);

    const turnstileRef = useRef<TurnstileInstance | null>(null);

    const resetTurnstile = () => {
        setTurnstileToken('');
        turnstileRef.current?.reset();
    };

    const handleSubmit = async (e) => {
        if (e) e.preventDefault();
        setError('');
        setIsSent(false);

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!email.trim() || !emailRegex.test(email.trim())) {
            setError('Email tidak valid');
            return;
        }

        if (!turnstileToken) {
            setError('Anda harus menyelesaikan verifikasi keamanan terlebih dahulu');
            return;
        }

        setLoading(true);
        try {
            await api.post('/auth/forgot-password', {
                email: email.trim().toLowerCase(),
                turnstileToken,
            });
            setLoading(false);
            setIsSent(true);
            resetTurnstile();
        } catch (err: any) {
            setLoading(false);
            resetTurnstile();
            const msg = err.response?.data?.message || 'Gagal mengirim tautan reset password. Silakan coba lagi.';
            setError(msg);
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
                <div className="w-full max-w-[390px] bg-[#161e29]/90 backdrop-blur-2xl rounded-2xl border border-white/15 shadow-[0_24px_50px_rgba(0,0,0,0.45),inset_0_1px_0_0_rgba(255,255,255,0.2)] p-6 sm:p-7">
                    <div className="flex flex-col items-center text-center mb-5">
                        <div className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-[#25303d] mb-2.5 shadow-inner">
                            <span className="material-symbols-outlined text-white text-xl">lock_reset</span>
                        </div>
                        <h1 className="font-display font-black text-xl tracking-tight text-white uppercase">
                            STUDIO CUKUR
                        </h1>
                        <p className="text-[11px] text-slate-300 mt-0.5">
                            Privat room hairmaker by <span className="text-white font-medium">emha.fahmifu.</span>
                        </p>
                    </div>

                    <div className="mb-5 pb-3 border-b border-white/10">
                        <h2 className="font-display font-bold text-sm tracking-wider text-white uppercase">
                            LUPA PASSWORD
                        </h2>
                        <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                            Masukkan email terdaftar Anda untuk menerima tautan reset password akun Studio Cukur.
                        </p>
                    </div>

                    {/* Pop-up / Banner Error Handling Merah Kaca */}
                    {error && (
                        <div className="flex items-center gap-2.5 p-3 rounded-lg text-xs mb-4 border border-[#c97885]/40 bg-[#28151a]/95 text-[#f0c4cb] backdrop-blur-sm animate-fadeIn shadow-sm">
                            <span className="material-symbols-outlined text-[18px] shrink-0 text-[#e08a98]">error</span>
                            <p className="leading-relaxed text-[#f0c4cb] font-medium">{error}</p>
                        </div>
                    )}

                    {/* Banner Tautan Terkirim */}
                    {isSent && (
                        <div className="mb-4 p-3 rounded-lg bg-[#274b73]/60 border border-blue-400/30 text-xs">
                            <div className="flex items-start gap-2.5">
                                <span className="material-symbols-outlined text-blue-300 text-lg shrink-0 mt-0.5">mark_email_read</span>
                                <div>
                                    <h4 className="text-xs font-bold tracking-wider text-white uppercase">Tautan Terkirim!</h4>
                                    <p className="text-[11px] text-slate-200 mt-0.5 leading-snug">
                                        Instruksi reset sandi telah dikirimkan ke <span className="text-white font-semibold">{email}</span>. Cek folder kotak masuk atau spam.
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                        <div className="flex flex-col gap-1">
                            <label className="text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
                                Email Terdaftar
                            </label>
                            <div className="relative">
                                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[17px]">
                                    mail
                                </span>
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(e) => {
                                        setEmail(e.target.value);
                                        if (error) setError('');
                                    }}
                                    placeholder=" nama@gmail.com"
                                    className="w-full h-10 pl-9 pr-3 bg-[#0f141c]/90 text-white placeholder:text-slate-500 text-xs sm:text-sm rounded-lg border border-white/10 focus:border-white/30 focus:outline-none transition-colors"
                                />
                            </div>
                        </div>

                        {/* Widget Cloudflare Turnstile Asli */}
                        <div className="w-full">
                            <Turnstile
                                ref={turnstileRef}
                                siteKey={import.meta.env.VITE_TURNSTILE_SITE_KEY || (import.meta.env.DEV ? '1x00000000000000000000AA' : '')}
                                onSuccess={(token) => {
                                    setTurnstileToken(token);
                                    if (error && error.includes('verifikasi')) setError('');
                                }}
                                onExpire={() => setTurnstileToken('')}
                                onError={() => {
                                    setTurnstileToken('');
                                    setError('Verifikasi Turnstile gagal dimuat. Silakan muat ulang.');
                                }}
                                options={{ theme: 'dark', size: 'flexible' }}
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full h-11 bg-white hover:bg-slate-100 text-neutral-900 font-bold text-xs uppercase tracking-wider rounded-lg shadow-md active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                        >
                            <span>{loading ? 'MEMPROSES...' : isSent ? 'KIRIM ULANG LINK' : 'RESET PASSWORD'}</span>
                            <span className="material-symbols-outlined text-[17px]">arrow_forward</span>
                        </button>
                    </form>

                    <div className="mt-5 p-3 rounded-lg bg-[#22262c]/70 border border-white/5 flex items-start gap-2.5">
                        <span className="material-symbols-outlined text-blue-300 text-[17px] shrink-0 mt-0.5">info</span>
                        <p className="text-[11px] text-slate-300 leading-relaxed">
                            Pastikan cek folder <span className="text-white font-medium">Inbox</span> atau{' '}
                            <span className="text-white font-medium">Spam</span> pada email Anda.
                        </p>
                    </div>
                </div>
            </main>
        </div>
    );
}
