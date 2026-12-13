import api from '../services/api';
import { useState, useRef } from 'react';
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile';

export default function RegisterPage({ onNavigate }) {
    const [formData, setFormData] = useState({
        fullName: '',
        phone: '',
        email: '',
        password: '',
        confirmPassword: '',
    });
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [error, setError] = useState('');
    const [turnstileToken, setTurnstileToken] = useState('');
    const [loading, setLoading] = useState(false);

    const phoneInputRef = useRef<HTMLInputElement>(null);
    const emailInputRef = useRef<HTMLInputElement>(null);
    const passwordInputRef = useRef<HTMLInputElement>(null);
    const confirmPasswordInputRef = useRef<HTMLInputElement>(null);
    const turnstileRef = useRef<TurnstileInstance | null>(null);

    const resetTurnstile = () => {
        setTurnstileToken('');
        turnstileRef.current?.reset();
    };

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
        if (error) setError('');
    };

    const handleSubmit = async (e) => {
        if (e) e.preventDefault();
        setError('');

        // 1. Cek apakah form belum diisi semua
        if (
            !formData.fullName.trim() ||
            !formData.phone.trim() ||
            !formData.email.trim() ||
            !formData.password ||
            !formData.confirmPassword
        ) {
            setError('Lengkapi data untuk melanjutkan');
            return;
        }

        // 2. Cek nomor telepon (bukan angka atau tidak sesuai format)
        const isDigitsOnly = /^\d+$/.test(formData.phone.trim());
        const isIndoFormat = /^(08|628)\d{8,11}$/.test(formData.phone.trim());
        if (!isDigitsOnly || !isIndoFormat) {
            setError('Nomor telepon tidak valid (contoh: 081234567890)');
            return;
        }

        // 3. Cek format email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(formData.email.trim())) {
            setError('Format email tidak valid');
            return;
        }

        // 4. Cek password minimal 8 karakter dan kombinasi huruf & angka
        if (formData.password.length < 8) {
            setError('Password minimal 8 karakter');
            return;
        }
        if (!/[A-Za-z]/.test(formData.password) || !/\d/.test(formData.password)) {
            setError('Password harus mengandung kombinasi huruf dan angka');
            return;
        }

        // 5. Cek konfirmasi password cocok
        if (formData.password !== formData.confirmPassword) {
            setError('Konfirmasi password tidak sesuai');
            return;
        }

        // 6. Cek verifikasi Turnstile
        if (!turnstileToken) {
            setError('Anda harus menyelesaikan verifikasi keamanan terlebih dahulu');
            return;
        }

        setLoading(true);

        try {
            const res = await api.post('/auth/register', {
                full_name: formData.fullName.trim(),
                email: formData.email.trim().toLowerCase(),
                no_whatsapp: formData.phone.trim(),
                password: formData.password,
                confirmPassword: formData.confirmPassword,
                turnstileToken,
            });

            setLoading(false);
            alert(res.data?.message || 'Pendaftaran berhasil! Akun Anda telah terdaftar. Silakan login.');
            onNavigate('login');
        } catch (err: any) {
            setLoading(false);
            resetTurnstile();
            const msg = err.response?.data?.message || 'Pendaftaran gagal. Periksa koneksi Anda.';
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
                        onClick={() => onNavigate('home')}
                        type="button"
                        className="metallic-glass inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wider text-slate-200 hover:text-white transition-all cursor-pointer"
                    >
                        <span className="material-symbols-outlined text-[15px]">arrow_back</span>
                        <span>Back to Home</span>
                    </button>
                </div>
            </header>

            {/* Main Container */}
            <main className="relative z-10 w-full pt-20 min-h-screen flex items-center justify-center px-4 py-8">
                <div className="w-full max-w-[390px] bg-[#161e29]/90 backdrop-blur-2xl rounded-2xl border border-white/15 shadow-[0_20px_48px_rgba(0,0,0,0.5),inset_0_1px_0_0_rgba(255,255,255,0.2)] p-6 sm:p-7">
                    <div className="text-center mb-5 flex flex-col items-center">
                        <div className="mb-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/20 text-[10px] uppercase font-bold tracking-wider">
                            <span className="material-symbols-outlined text-[13px]">how_to_reg</span>
                            <span>Daftar Akun Baru</span>
                        </div>
                        <h1 className="font-display font-black text-xl text-white tracking-tight uppercase">
                            STUDIO CUKUR
                        </h1>
                        <p className="text-[11px] text-slate-300 mt-0.5">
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

                    {/* Form Pendaftaran */}
                    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
                        {/* Nama Lengkap */}
                        <div className="flex flex-col gap-1">
                            <label className="text-[11px] uppercase font-bold text-slate-300 tracking-wider">
                                Nama Lengkap
                            </label>
                            <div className="relative flex items-center">
                                <span className="material-symbols-outlined absolute left-3 text-slate-400 text-[17px]">person</span>
                                <input
                                    name="fullName"
                                    type="text"
                                    required
                                    value={formData.fullName}
                                    onChange={handleChange}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            phoneInputRef.current?.focus();
                                        }
                                    }}
                                    placeholder=" Contoh: Andre Bagus"
                                    className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#0f141c]/90 text-white placeholder:text-slate-500 text-xs sm:text-sm border border-white/10 focus:border-white/30 focus:outline-none transition-colors"
                                />
                            </div>
                        </div>

                        {/* Nomor WA */}
                        <div className="flex flex-col gap-1">
                            <div className="flex justify-between items-center text-[11px] uppercase font-bold text-slate-300 tracking-wider">
                                <span>Nomor Telepon Aktif</span>
                                <span className="text-slate-400 text-[10px] lowercase font-normal">aktif wa</span>
                            </div>
                            <div className="relative flex items-center">
                                <span className="material-symbols-outlined absolute left-3 text-slate-400 text-[17px]">phone</span>
                                <input
                                    ref={phoneInputRef}
                                    name="phone"
                                    type="tel"
                                    required
                                    value={formData.phone}
                                    onChange={handleChange}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            const isDigitsOnly = /^\d+$/.test(formData.phone.trim());
                                            const isIndoFormat = /^(08|628)\d{8,11}$/.test(formData.phone.trim());
                                            if (!isDigitsOnly || !isIndoFormat) {
                                                setError('Nomor telepon tidak valid');
                                                return;
                                            }
                                            setError('');
                                            emailInputRef.current?.focus();
                                        }
                                    }}
                                    placeholder=" 08xxxxxxxxxx"
                                    className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#0f141c]/90 text-white placeholder:text-slate-500 text-xs sm:text-sm border border-white/10 focus:border-white/30 focus:outline-none transition-colors"
                                />
                            </div>
                        </div>

                        {/* Email */}
                        <div className="flex flex-col gap-1">
                            <label className="text-[11px] uppercase font-bold text-slate-300 tracking-wider">Email</label>
                            <div className="relative flex items-center">
                                <span className="material-symbols-outlined absolute left-3 text-slate-400 text-[17px]">mail</span>
                                <input
                                    ref={emailInputRef}
                                    name="email"
                                    type="email"
                                    required
                                    value={formData.email}
                                    onChange={handleChange}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                                            if (!formData.email.trim() || !emailRegex.test(formData.email.trim())) {
                                                setError('Email tidak valid');
                                                return;
                                            }
                                            setError('');
                                            passwordInputRef.current?.focus();
                                        }
                                    }}
                                    placeholder=" nama@gmail.com"
                                    className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#0f141c]/90 text-white placeholder:text-slate-500 text-xs sm:text-sm border border-white/10 focus:border-white/30 focus:outline-none transition-colors"
                                />
                            </div>
                        </div>

                        {/* Password */}
                        <div className="flex flex-col gap-1">
                            <label className="text-[11px] uppercase font-bold text-slate-300 tracking-wider">Password</label>
                            <div className="relative flex items-center">
                                <span className="material-symbols-outlined absolute left-3 text-slate-400 text-[17px]">lock</span>
                                <input
                                    ref={passwordInputRef}
                                    name="password"
                                    type={showPassword ? 'text' : 'password'}
                                    required
                                    value={formData.password}
                                    onChange={handleChange}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            if (formData.password.length < 8) {
                                                setError('Password minimal 8 karakter');
                                                return;
                                            }
                                            setError('');
                                            confirmPasswordInputRef.current?.focus();
                                        }
                                    }}
                                    placeholder=" Minimal 8 karakter"
                                    className="w-full h-10 pl-9 pr-10 rounded-lg bg-[#0f141c]/90 text-white placeholder:text-slate-500 text-xs sm:text-sm border border-white/10 focus:border-white/30 focus:outline-none transition-colors"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 text-slate-400 hover:text-white cursor-pointer"
                                >
                                    <span className="material-symbols-outlined text-[17px]">
                                        {showPassword ? 'visibility_off' : 'visibility'}
                                    </span>
                                </button>
                            </div>
                        </div>

                        {/* Konfirmasi Password */}
                        <div className="flex flex-col gap-1">
                            <label className="text-[11px] uppercase font-bold text-slate-300 tracking-wider">Konfirmasi Password</label>
                            <div className="relative flex items-center">
                                <span className="material-symbols-outlined absolute left-3 text-slate-400 text-[17px]">lock</span>
                                <input
                                    ref={confirmPasswordInputRef}
                                    name="confirmPassword"
                                    type={showConfirm ? 'text' : 'password'}
                                    required
                                    value={formData.confirmPassword}
                                    onChange={handleChange}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            if (formData.password !== formData.confirmPassword) {
                                                setError('Konfirmasi password tidak sesuai');
                                                return;
                                            }
                                            handleSubmit(e);
                                        }
                                    }}
                                    placeholder=" Ulangi password"
                                    className="w-full h-10 pl-9 pr-10 rounded-lg bg-[#0f141c]/90 text-white placeholder:text-slate-500 text-xs sm:text-sm border border-white/10 focus:border-white/30 focus:outline-none transition-colors"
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

                        {/* Widget Cloudflare Turnstile Asli */}
                        <div className="w-full pt-1">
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

                        {/* Tombol Submit */}
                        <button
                            type="submit"
                            disabled={loading}
                            className="mt-2 w-full h-11 bg-white text-neutral-900 hover:bg-slate-100 rounded-lg font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60"
                        >
                            <span className="material-symbols-outlined text-[17px]">check_circle</span>
                            <span>{loading ? 'Memproses...' : 'DAFTAR'}</span>
                        </button>

                        {/* Link kembali ke Login */}
                        <div className="pt-2 text-center flex items-center justify-center gap-1.5 text-xs text-slate-400">
                            <span>Sudah punya akun?</span>
                            <button
                                type="button"
                                onClick={() => onNavigate('login')}
                                className="font-semibold text-blue-300 hover:text-blue-200 transition-colors hover:underline cursor-pointer text-xs"
                            >
                                Masuk di sini
                            </button>
                        </div>
                    </form>
                </div>
            </main>
        </div>
    );
}
