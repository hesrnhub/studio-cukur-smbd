import api from '../services/api';
import { useState, useRef } from 'react';
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile';
import { useAuth } from '../context/AuthContext';

export default function LoginPage({ onNavigate }) {
    const { login } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [remember, setRemember] = useState(false);
    const [error, setError] = useState('');
    const [turnstileToken, setTurnstileToken] = useState('');
    const [loading, setLoading] = useState(false);

    const passwordInputRef = useRef<HTMLInputElement>(null);
    const turnstileRef = useRef<TurnstileInstance | null>(null);

    const resetTurnstile = () => {
        setTurnstileToken('');
        turnstileRef.current?.reset();
    };

    const handleSubmit = async (e) => {
        if (e) e.preventDefault();
        setError('');

        // 1. Jika form kosong
        if (!email.trim() || !password) {
            setError('Silakan masukkan email dan password');
            return;
        }

        // 2. Jika Cloudflare Turnstile belum terverifikasi
        if (!turnstileToken) {
            setError('Anda harus menyelesaikan verifikasi keamanan terlebih dahulu');
            return;
        }

        // 3. Jika format email tidak valid
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email.trim())) {
            setError('Format email tidak valid');
            return;
        }

        if (password.length < 8) {
            setError('Password minimal 8 karakter');
            return;
        }

        setLoading(true);

        try {
            const res = await api.post('/auth/login', {
                email: email.trim().toLowerCase(),
                password,
                remember_me: remember,
                turnstileToken,
            });

            const { user } = res.data;
            if (user) {
                login(user);
            }

            setLoading(false);

            const role = String(user?.role || '').toLowerCase();
            const isStaff = role === 'admin' || role === 'superadmin';
            if (isStaff) {
                onNavigate('admin');
            } else {
                onNavigate('customer');
            }
        } catch (err: any) {
            setLoading(false);
            resetTurnstile();
            const msg = err.response?.data?.message || 'Terjadi kesalahan saat login, silakan coba lagi';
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
            {/* Background specular reflections (terang ke gelap metalik) */}
            <div className="fixed inset-0 pointer-events-none z-0 bg-[radial-gradient(ellipse_90%_45%_at_50%_0%,rgba(255,255,255,0.45)_0%,transparent_65%),radial-gradient(ellipse_70%_40%_at_50%_50%,rgba(255,255,255,0.12)_0%,transparent_60%)]" />

            {/* Header: Seragam dengan Navbar Homescreen */}
            <header className="fixed top-0 w-full z-50 bg-[#18212c]/90 backdrop-blur-md border-b border-white/10 shadow-[0_4px_20px_rgba(0,0,0,0.25)]">
                <div className="h-16 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
                    <button
                        type="button"
                        onClick={() => onNavigate('home')}
                        className="group flex items-center cursor-pointer"
                    >
                        <div className="rounded-sm border-[2.5px] border-white px-2 py-0.5 text-center tracking-tighter text-white transition-colors duration-200 group-hover:bg-white group-hover:text-neutral-900">
                            <div className="font-display text-[13px] font-black leading-none">STUDIO</div>
                            <div className="font-display text-[13px] font-black leading-none">CUKUR</div>
                        </div>
                    </button>

                    <button
                        onClick={() => onNavigate('home')}
                        type="button"
                        className="metallic-glass inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wider text-slate-200 hover:text-white transition-all cursor-pointer"
                    >
                        <span className="material-symbols-outlined text-[15px]">arrow_back</span>
                        <span>Back to Home</span>
                    </button>
                </div>
            </header>

            {/* Main Form Container */}
            <main className="relative z-10 w-full pt-20 min-h-screen flex items-center justify-center px-4 py-8">
                <div className="w-full max-w-[390px] bg-[#161e29]/90 backdrop-blur-2xl rounded-2xl border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.5),inset_0_1px_0_0_rgba(255,255,255,0.2)] p-6 sm:p-7">
                    {/* Header Card Brand */}
                    <div className="text-center flex flex-col items-center mb-5">
                        <h1 className="font-display font-black text-xl tracking-tight text-white uppercase drop-shadow-sm">
                            STUDIO CUKUR
                        </h1>
                        <p className="text-[11px] text-slate-300 mt-0.5 tracking-normal">
                            Privat room hairmaker by <span className="text-white font-medium">emha.fahmifu.</span>
                        </p>
                    </div>

                    {/* Pop-up / Banner Error Handling Merah Kaca */}
                    {error && (
                        <div className="flex items-center gap-2.5 p-3 rounded-lg text-xs mb-4 border border-[#c97885]/40 bg-[#28151a]/95 text-[#f0c4cb] backdrop-blur-sm animate-fadeIn shadow-sm">
                            <span className="material-symbols-outlined text-[18px] shrink-0 text-[#e08a98]">error</span>
                            <p className="leading-relaxed text-[#f0c4cb] font-medium">{error}</p>
                        </div>
                    )}

                    {/* Sub Header Card */}
                    <div className="flex items-start justify-between pb-3 mb-4 border-b border-white/10">
                        <div>
                            <h2 className="font-display font-bold text-sm text-white tracking-wide uppercase">LOGIN</h2>
                            <p className="text-[11px] text-slate-400 mt-0.5">Masuk untuk akses lebih lengkap</p>
                        </div>
                    </div>

                    {/* Form Component: noValidate mencegah tooltip bawaan browser yang merusak tampilan */}
                    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3.5">
                        {/* Field: Email */}
                        <div className="flex flex-col gap-1">
                            <label className="text-[11px] font-bold text-slate-300 tracking-wider uppercase" htmlFor="email">
                                Email
                            </label>
                            <div className="relative group">
                                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[17px]">
                                    mail
                                </span>
                                <input
                                    id="email"
                                    type="email"
                                    value={email}
                                    onChange={(e) => {
                                        setEmail(e.target.value);
                                        if (error) setError('');
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            passwordInputRef.current?.focus();
                                        }
                                    }}
                                    placeholder=" nama@gmail.com"
                                    className="w-full h-11 bg-[#0f141c] text-white placeholder:text-slate-500 text-xs sm:text-sm rounded-xl pl-9 pr-3 border border-white/15 focus:border-slate-200 focus:bg-[#0f141c] focus:outline-none focus:ring-2 focus:ring-white/20 focus:shadow-[0_0_15px_rgba(255,255,255,0.2),inset_0_1px_1px_rgba(255,255,255,0.12)] active:scale-[0.99] transition-all duration-200"
                                />
                            </div>
                        </div>

                        {/* Field: Password */}
                        <div className="flex flex-col gap-1">
                            <label className="text-[11px] font-bold text-slate-300 tracking-wider uppercase" htmlFor="password">
                                Password
                            </label>
                            <div className="relative group">
                                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[17px]">
                                    lock
                                </span>
                                <input
                                    ref={passwordInputRef}
                                    id="password"
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => {
                                        setPassword(e.target.value);
                                        if (error) setError('');
                                    }}
                                    placeholder=" Minimal 8 karakter"
                                    className="w-full h-11 bg-[#0f141c] text-white placeholder:text-slate-500 text-xs sm:text-sm rounded-xl pl-9 pr-10 border border-white/15 focus:border-slate-200 focus:bg-[#0f141c] focus:outline-none focus:ring-2 focus:ring-white/20 focus:shadow-[0_0_15px_rgba(255,255,255,0.2),inset_0_1px_1px_rgba(255,255,255,0.12)] active:scale-[0.99] transition-all duration-200"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer"
                                >
                                    <span className="material-symbols-outlined text-[17px]">
                                        {showPassword ? 'visibility_off' : 'visibility'}
                                    </span>
                                </button>
                            </div>
                        </div>

                        {/* Opsi: Lupa Password & Ingat Saya */}
                        <div className="flex items-center justify-between pt-0.5 text-xs">
                            <button
                                type="button"
                                onClick={() => onNavigate('forgot-password')}
                                className="text-[11px] text-slate-400 hover:text-white transition-colors underline-offset-4 hover:underline cursor-pointer"
                            >
                                Lupa Password?
                            </button>
                            <label className="flex items-center gap-1.5 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={remember}
                                    onChange={(e) => setRemember(e.target.checked)}
                                    className="w-3.5 h-3.5 rounded bg-[#0f141c] border-white/20 accent-slate-300 cursor-pointer"
                                />
                                <span className="text-[11px] text-slate-400">Ingat Saya</span>
                            </label>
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

                        {/* Tombol Masuk */}
                        <button
                            type="submit"
                            disabled={loading}
                            className="mt-1 w-full h-11 rounded-lg bg-white text-neutral-900 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg hover:bg-slate-100 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
                        >
                            <span>{loading ? 'Memproses...' : 'MASUK'}</span>
                            <span className="material-symbols-outlined text-[17px]">arrow_forward</span>
                        </button>
                    </form>

                    {/* Redirection Link ke Register */}
                    <div className="text-center mt-5 pt-3 border-t border-white/5">
                        <p className="text-xs text-slate-400">
                            Belum punya akun?
                            <button
                                type="button"
                                onClick={() => onNavigate('register')}
                                className="font-semibold text-blue-300 hover:text-blue-200 transition-colors hover:underline ml-1 cursor-pointer text-xs"
                            >
                                Daftar Sekarang
                            </button>
                        </p>
                    </div>
                </div>
            </main>
        </div>
    );
}
