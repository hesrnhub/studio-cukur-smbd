import { useState, useEffect, useCallback, useRef } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

interface AdminItem {
  id: string;
  username: string;
  full_name: string;
  email: string;
  no_whatsapp: string;
  branch_id?: string | null;
  nama_cabang?: string | null;
  is_active: boolean;
  is_owner?: boolean;
  last_login: string | null;
  created_at: string;
}

interface BranchOption {
  id: string;
  nama_cabang: string;
  kota: string;
}

function isValidWaNumber(raw: string): boolean {
  const digits = raw.replace(/[\s\-()+]/g, '');
  if (!/^\d+$/.test(digits)) return false;
  const normalized = digits.startsWith('62')
    ? digits
    : digits.startsWith('0')
      ? `62${digits.slice(1)}`
      : digits.startsWith('8')
        ? `62${digits}`
        : digits;
  return /^628\d{8,12}$/.test(normalized);
}

export default function AdminKelolaView() {
  const { user } = useAuth();
  const isSuperAdmin = String(user?.role || '').toLowerCase() === 'superadmin';
  const [admins, setAdmins] = useState<AdminItem[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<{ message: string; variant: 'success' | 'danger' } | null>(null);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'true' | 'false'>('all');

  // Modal Tambah
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({
    username: '',
    full_name: '',
    email: '',
    no_whatsapp: '',
    branch_id: '',
  });
  const [addSubmitting, setAddSubmitting] = useState(false);
  const [addError, setAddError] = useState('');
  const addFullNameRef = useRef<HTMLInputElement>(null);
  const addEmailRef = useRef<HTMLInputElement>(null);
  const addWhatsappRef = useRef<HTMLInputElement>(null);

  // Modal Edit Profil
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState<AdminItem | null>(null);
  const [editForm, setEditForm] = useState({
    full_name: '',
    email: '',
    no_whatsapp: '',
    branch_id: '',
  });
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState('');

  // Modal Konfirmasi Toggle Status
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [targetAdmin, setTargetAdmin] = useState<AdminItem | null>(null);
  const [statusSubmitting, setStatusSubmitting] = useState(false);

  // Reset Password State
  const [resettingId, setResettingId] = useState<string | null>(null);

  const fetchAdmins = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, any> = { limit: 50 };
      if (search.trim()) params.search = search.trim();
      if (filterStatus !== 'all') params.is_active = filterStatus;

      const [res, brRes] = await Promise.all([
        api.get('/admins', { params }),
        api.get('/branches', { params: { all: 'true' } }).catch(() => ({ data: { data: [] } })),
      ]);
      setAdmins(Array.isArray(res.data?.data) ? res.data.data : []);
      const brList = Array.isArray(brRes.data?.data) ? brRes.data.data : [];
      setBranches(brList);
      if (brList.length > 0) {
        setAddForm((f) => (f.branch_id ? f : { ...f, branch_id: brList[0].id }));
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal memuat daftar admin dari server.');
      setAdmins([]);
    } finally {
      setLoading(false);
    }
  }, [search, filterStatus]);

  useEffect(() => {
    fetchAdmins();
  }, [fetchAdmins]);

  // Handle Tambah Admin Baru
  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');

    const username = addForm.username.trim().toLowerCase();
    const full_name = addForm.full_name.trim();
    const email = addForm.email.trim().toLowerCase();
    const no_whatsapp = addForm.no_whatsapp.trim();

    if (!username && !full_name && !email && !no_whatsapp) {
      setAddError('Semua field wajib diisi.');
      return;
    }
    if (username.length < 3 || username.length > 30 || !/^[a-z0-9._-]+$/.test(username)) {
      setAddError('Username harus 3-30 karakter (huruf kecil, angka, titik, underscore, atau "-").');
      return;
    }
    if (!full_name || full_name.length < 2) {
      setAddError('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setAddError('Format alamat email tidak valid.');
      return;
    }
    if (!no_whatsapp) {
      setAddError('Nomor WhatsApp wajib diisi.');
      return;
    }
    if (!isValidWaNumber(no_whatsapp)) {
      setAddError('Format nomor WhatsApp tidak valid (contoh: 081234567890).');
      return;
    }

    setAddSubmitting(true);
    try {
      const payload = {
        username,
        full_name,
        email,
        no_whatsapp,
        ...(addForm.branch_id ? { branch_id: addForm.branch_id } : {}),
      };

      const res = await api.post('/admins', payload);
      setNotice({ message: res.data?.message || 'Staff baru berhasil dibuat!', variant: 'success' });
      setShowAddModal(false);
      setAddForm({ username: '', full_name: '', email: '', no_whatsapp: '', branch_id: branches[0]?.id || '' });
      await fetchAdmins();
    } catch (err: any) {
      setAddError(err.response?.data?.message || 'Gagal menambahkan admin baru.');
    } finally {
      setAddSubmitting(false);
    }
  };

  // Handle Edit Profil Admin
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAdmin) return;
    setEditError('');

    const full_name = editForm.full_name.trim();
    const email = editForm.email.trim().toLowerCase();
    const no_whatsapp = editForm.no_whatsapp.trim();

    if (!full_name || full_name.length < 2) {
      setEditError('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setEditError('Format alamat email tidak valid.');
      return;
    }
    if (!no_whatsapp) {
      setEditError('Nomor WhatsApp wajib diisi.');
      return;
    }
    if (!isValidWaNumber(no_whatsapp)) {
      setEditError('Format nomor WhatsApp tidak valid (contoh: 081234567890).');
      return;
    }

    setEditSubmitting(true);
    try {
      const payload = {
        full_name,
        email,
        no_whatsapp,
        ...(editForm.branch_id ? { branch_id: editForm.branch_id } : {}),
      };

      await api.patch(`/admins/${editingAdmin.id}/profile`, payload);
      setNotice({ message: `Profil admin ${editingAdmin.username} berhasil diperbarui.`, variant: 'success' });
      setShowEditModal(false);
      setEditingAdmin(null);
      await fetchAdmins();
    } catch (err: any) {
      setEditError(err.response?.data?.message || 'Gagal memperbarui profil admin.');
    } finally {
      setEditSubmitting(false);
    }
  };

  // Handle Buka Modal Konfirmasi Status
  const promptToggleStatus = (admin: AdminItem) => {
    setTargetAdmin(admin);
    setShowConfirmModal(true);
  };

  // Handle Eksekusi Toggle Status
  const handleConfirmStatus = async () => {
    if (!targetAdmin) return;
    setStatusSubmitting(true);
    setError('');
    try {
      const newStatus = !targetAdmin.is_active;
      const res = await api.patch(`/admins/${targetAdmin.id}/status`, { is_active: newStatus });
      setNotice({
        message: res.data?.message || `Status admin berhasil diubah menjadi ${newStatus ? 'Aktif' : 'Nonaktif'}.`,
        variant: newStatus ? 'success' : 'danger',
      });
      setShowConfirmModal(false);
      setTargetAdmin(null);
      await fetchAdmins();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal mengubah status admin.');
    } finally {
      setStatusSubmitting(false);
    }
  };

  // Handle Kirim Ulang Tautan Reset Password
  const handleResetPassword = async (admin: AdminItem) => {
    setResettingId(admin.id);
    setError('');
    setNotice(null);
    try {
      const res = await api.post(`/admins/${admin.id}/reset-password`);
      setNotice({
        message: res.data?.message || `Tautan reset password berhasil dikirim ke email ${admin.email}`,
        variant: 'success',
      });
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal mengirimkan tautan reset password.');
    } finally {
      setResettingId(null);
    }
  };

  const totalAdmins = admins.length;
  const activeAdmins = admins.filter((a) => a.is_active).length;
  const inactiveAdmins = totalAdmins - activeAdmins;

  return (
    <div className="space-y-6">
      {/* Header & Tombol Tambah */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-slate-600">
              HAK AKSES &amp; KONTROL SISTEM
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-[#18212c] text-amber-300 border border-[#18212c] shadow-sm">
              {isSuperAdmin ? 'SUPERADMIN KHUSUS' : 'OWNER KHUSUS'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-neutral-900 font-headline">
            {isSuperAdmin ? 'KELOLA ADMIN & OWNER' : 'KELOLA KARYAWAN & STAFF'}
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            {isSuperAdmin
              ? 'Kelola akun Admin & Staff operasional barbershop. Akun Owner utama bersifat paten.'
              : 'Akun Owner bersifat paten. Kelola akun Staff cabang (akses operasional tanpa pengaturan libur).'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setAddError('');
            setShowAddModal(true);
          }}
          className="px-4 py-2.5 rounded-xl bg-neutral-900 text-white text-xs font-headline font-black uppercase tracking-wider shadow-lg cursor-pointer hover:bg-neutral-800 hover:shadow-[0_4px_20px_rgba(0,0,0,0.3)] transition-all duration-200 hover:scale-105 active:scale-95 flex items-center gap-2 self-start sm:self-auto border border-white/20"
        >
          <span className="material-symbols-outlined text-[18px]">person_add</span>
          <span>{isSuperAdmin ? 'Tambah Admin Baru' : 'Tambah Staff Baru'}</span>
        </button>
      </div>

      {/* Alert Notifikasi Sukses / Nonaktif / Error */}
      {notice && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center justify-between gap-3 shadow-lg border ${
            notice.variant === 'danger'
              ? 'bg-[#28151a]/95 border-[#c97885]/40 text-[#f0c4cb]'
              : 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <span
              className={`material-symbols-outlined text-[18px] ${
                notice.variant === 'danger' ? 'text-[#e08a98]' : 'text-emerald-400'
              }`}
            >
              {notice.variant === 'danger' ? 'block' : 'check_circle'}
            </span>
            <span>{notice.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className={`${notice.variant === 'danger' ? 'text-[#e08a98]' : 'text-emerald-400'} hover:text-white cursor-pointer`}
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs flex items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#e08a98] text-[18px]">error</span>
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError('')}
            className="text-[#e08a98] hover:text-white cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}

      {/* Kartu Ringkasan Statistik */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="metallic-glass rounded-2xl p-4 bg-[#18212c]/95 border border-white/15 shadow-xl flex items-center justify-between transition-all duration-300 ease-out hover:-translate-y-1 hover:scale-[1.02] hover:border-slate-300/40 hover:bg-[#1c2635] hover:shadow-[0_20px_40px_rgba(0,0,0,0.4),0_0_20px_rgba(155,183,212,0.2)] active:scale-[0.98]">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Admin</div>
            <div className="text-2xl font-black text-white font-headline mt-0.5">{totalAdmins}</div>
          </div>
        </div>

        <div className="metallic-glass group rounded-2xl p-4 bg-[#18212c]/95 border border-white/15 shadow-xl flex items-center justify-between transition-all duration-300 ease-out hover:-translate-y-1 hover:scale-[1.02] hover:border-slate-300/40 hover:bg-[#1c2635] hover:shadow-[0_20px_40px_rgba(0,0,0,0.4),0_0_20px_rgba(155,183,212,0.2)] active:scale-[0.98]">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Admin Aktif</div>
            <div className="text-2xl font-black text-white font-headline mt-0.5">{activeAdmins}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-300 border border-emerald-500/30 transition-transform duration-300 group-hover:scale-110">
            <span className="material-symbols-outlined text-[20px]">verified_user</span>
          </div>
        </div>

        <div className="metallic-glass group rounded-2xl p-4 bg-[#18212c]/95 border border-white/15 shadow-xl flex items-center justify-between transition-all duration-300 ease-out hover:-translate-y-1 hover:scale-[1.02] hover:border-slate-300/40 hover:bg-[#1c2635] hover:shadow-[0_20px_40px_rgba(0,0,0,0.4),0_0_20px_rgba(155,183,212,0.2)] active:scale-[0.98]">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Admin Nonaktif</div>
            <div className="text-2xl font-black text-white font-headline mt-0.5">{inactiveAdmins}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#9e3546]/20 flex items-center justify-center text-[#e08a98] border border-[#c97885]/40 transition-transform duration-300 group-hover:scale-110">
            <span className="material-symbols-outlined text-[20px]">block</span>
          </div>
        </div>
      </div>

      {/* Toolbar Filter & Pencarian */}
      <div className="metallic-glass rounded-2xl p-3.5 bg-[#18212c]/90 border border-white/15 shadow-xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 transition-all duration-300 ease-out hover:border-slate-300/35 hover:shadow-[0_20px_45px_rgba(0,0,0,0.4),0_0_20px_rgba(155,183,212,0.16)]">
        <div className="relative flex-1 max-w-md">
          <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">
            search
          </span>
          <input
            type="text"
            placeholder="Cari admin (nama, username, email)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#131922] border border-white/10 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-[#a7c9f8] transition-colors"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-xl bg-[#131922] p-1 border border-white/10">
            <button
              type="button"
              onClick={() => setFilterStatus('all')}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-headline font-bold uppercase transition-all cursor-pointer active:scale-95 ${
                filterStatus === 'all'
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              onClick={() => setFilterStatus('true')}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-headline font-bold uppercase transition-all cursor-pointer active:scale-95 ${
                filterStatus === 'true'
                  ? 'bg-emerald-500 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Aktif
            </button>
            <button
              type="button"
              onClick={() => setFilterStatus('false')}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-headline font-bold uppercase transition-all cursor-pointer active:scale-95 ${
                filterStatus === 'false'
                  ? 'bg-[#9e3546] text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Nonaktif
            </button>
          </div>

          <button
            type="button"
            onClick={fetchAdmins}
            title="Refresh Data"
            className="p-2 rounded-xl bg-white/10 text-slate-300 hover:text-white hover:bg-white/20 transition-all cursor-pointer border border-white/10 active:scale-95"
          >
            <span className={`material-symbols-outlined text-[18px] ${loading ? 'animate-spin' : ''}`}>
              refresh
            </span>
          </button>
        </div>
      </div>

      {/* Tabel Utama Admin */}
      <div className="metallic-glass rounded-2xl overflow-hidden bg-[#1c2432]/95 border border-white/15 shadow-2xl transition-all duration-300 ease-out hover:border-slate-300/35 hover:shadow-[0_24px_50px_rgba(0,0,0,0.42),0_0_24px_rgba(155,183,212,0.16)]">
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-sm flex flex-col items-center justify-center gap-2">
            <span className="material-symbols-outlined text-3xl animate-spin text-[#a7c9f8]">progress_activity</span>
            <span>Memuat data admin dari server...</span>
          </div>
        ) : admins.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-2">
            <span className="material-symbols-outlined text-4xl text-slate-500">group_off</span>
            <p className="text-sm font-bold text-white uppercase">Tidak Ada Data Admin Ditemukan</p>
            <p className="text-xs max-w-sm mx-auto">
              {search || filterStatus !== 'all'
                ? 'Tidak ada admin yang cocok dengan kriteria pencarian/filter.'
                : 'Belum ada akun admin terdaftar. Klik "Tambah Admin Baru" untuk mendaftarkan admin pertama.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm text-slate-200">
              <thead className="bg-[#141b25] text-[10px] uppercase tracking-wider text-slate-300 border-b border-white/10">
                <tr>
                  <th className="px-5 py-3.5">Staff &amp; Username</th>
                  <th className="px-5 py-3.5">Cabang</th>
                  <th className="px-5 py-3.5">Kontak</th>
                  <th className="px-5 py-3.5">Login Terakhir</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {admins.map((adm) => (
                  <tr key={adm.id} className="hover:bg-white/5 transition-colors">
                    {/* Nama & Username */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-[#232d3b] border border-white/15 flex items-center justify-center text-white font-bold font-headline shadow-inner">
                          {adm.full_name?.charAt(0)?.toUpperCase() || 'A'}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-white font-headline text-sm">{adm.full_name}</span>
                            {adm.is_owner && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[9px] font-headline font-black uppercase tracking-wider">
                                OWNER PATEN
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#a7c9f8] font-mono">@{adm.username}</div>
                        </div>
                      </div>
                    </td>

                    {/* Cabang */}
                    <td className="px-5 py-4 text-xs whitespace-nowrap">
                      <span className="inline-flex items-center px-3 py-1 rounded-lg bg-[#141b25] border border-white/10 text-[#9cb4cc] font-semibold whitespace-nowrap">
                        {adm.nama_cabang || 'Pusat'}
                      </span>
                    </td>

                    {/* Kontak */}
                    <td className="px-5 py-4 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-slate-200">
                        <span className="material-symbols-outlined text-[14px] text-slate-400">mail</span>
                        <span>{adm.email}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                        <span className="material-symbols-outlined text-[14px] text-slate-400">call</span>
                        <span>{adm.no_whatsapp}</span>
                      </div>
                    </td>

                    {/* Login Terakhir */}
                    <td className="px-5 py-4 text-xs text-slate-300">
                      {adm.last_login ? (
                        <span>{new Date(adm.last_login).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })} WIB</span>
                      ) : (
                        <span className="text-slate-500 italic">Belum pernah login</span>
                      )}
                    </td>

                    {/* Status Pill */}
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          adm.is_active
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-[0_0_10px_rgba(52,211,153,0.15)]'
                            : 'bg-[#9e3546]/20 text-[#f0c4cb] border border-[#c97885]/40'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            adm.is_active ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-[#e08a98]'
                          }`}
                        />
                        {adm.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>

                    {/* Tombol Aksi */}
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-2">
                        {!adm.is_owner ? (
                          <button
                            type="button"
                            onClick={() => promptToggleStatus(adm)}
                            title={adm.is_active ? 'Nonaktifkan Admin' : 'Aktifkan Admin'}
                            aria-label={`${adm.is_active ? 'Nonaktifkan' : 'Aktifkan'} ${adm.full_name}`}
                            className={`w-9 h-9 rounded-xl border inline-flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                              adm.is_active
                                ? 'bg-white/10 hover:bg-[#9e3546]/35 border-white/10 hover:border-[#c97885]/40 text-slate-300 hover:text-[#f0c4cb]'
                                : 'bg-white/10 hover:bg-emerald-500/25 border-white/10 hover:border-emerald-400/40 text-slate-300 hover:text-emerald-200'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[17px]">
                              {adm.is_active ? 'block' : 'check_circle'}
                            </span>
                          </button>
                        ) : !isSuperAdmin ? (
                          <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-200 text-[10px] font-headline font-bold uppercase tracking-wider">
                            AKUN PATEN
                          </span>
                        ) : null}

                        {(isSuperAdmin || !adm.is_owner) && (
                          <>
                            {/* Tombol Edit Profil */}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAdmin(adm);
                                setEditForm({
                                  full_name: adm.full_name,
                                  email: adm.email,
                                  no_whatsapp: adm.no_whatsapp,
                                  branch_id: adm.branch_id || branches[0]?.id || '',
                                });
                                setEditError('');
                                setShowEditModal(true);
                              }}
                              title="Edit Nama, Email & WhatsApp"
                              aria-label={`Edit ${adm.full_name}`}
                              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-slate-200 hover:text-white inline-flex items-center justify-center transition-all cursor-pointer active:scale-95"
                            >
                              <span className="material-symbols-outlined text-[17px]">edit</span>
                            </button>

                            {/* Tombol Kirim Ulang Tautan Reset Password */}
                            <button
                              type="button"
                              onClick={() => handleResetPassword(adm)}
                              disabled={resettingId === adm.id || !adm.is_active}
                              title="Kirim tautan reset password ke email admin"
                              aria-label={`Reset password ${adm.full_name}`}
                              className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white border border-white/10 inline-flex items-center justify-center transition-all cursor-pointer active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <span className={`material-symbols-outlined text-[17px] ${resettingId === adm.id ? 'animate-spin' : ''}`}>
                                lock_reset
                              </span>
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL 1: Tambah Admin Baru */}
      {showAddModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-gradient-to-b from-[#253345] to-[#1b2636] border border-[#7b92ad]/35 p-6 text-white space-y-4 shadow-2xl animate-fadeSlide">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-headline font-black text-base uppercase">Tambah Admin Baru</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {addError && (
              <div className="p-3 rounded-xl bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs">
                {addError}
              </div>
            )}

            <form noValidate onSubmit={handleAddSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-headline uppercase font-bold text-slate-300 mb-1">
                  Username <span className="text-[#e08a98]">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="contoh: ryan.barber"
                  value={addForm.username}
                  onChange={(e) => setAddForm({ ...addForm, username: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addFullNameRef.current?.focus();
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#172230] border border-[#7b92ad]/25 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-[#a7c9f8] transition-colors"
                />
                <span className="text-[10px] text-slate-400">Minimal 3 karakter.</span>
              </div>

              <div>
                <label className="block text-[11px] font-headline uppercase font-bold text-slate-300 mb-1">
                  Nama Lengkap <span className="text-[#e08a98]">*</span>
                </label>
                <input
                  ref={addFullNameRef}
                  type="text"
                  required
                  placeholder="contoh: Ryan Pratama"
                  value={addForm.full_name}
                  onChange={(e) => setAddForm({ ...addForm, full_name: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addEmailRef.current?.focus();
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#172230] border border-[#7b92ad]/25 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-[#a7c9f8] transition-colors"
                />
              </div>

              <div>
                <label className="block text-[11px] font-headline uppercase font-bold text-slate-300 mb-1">
                  Alamat Email <span className="text-[#e08a98]">*</span>
                </label>
                <input
                  ref={addEmailRef}
                  type="email"
                  required
                  placeholder="contoh: ryan@gmail.com"
                  value={addForm.email}
                  onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addWhatsappRef.current?.focus();
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#172230] border border-[#7b92ad]/25 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-[#a7c9f8] transition-colors"
                />
              </div>

              <div>
                <label className="block text-[11px] font-headline uppercase font-bold text-slate-300 mb-1">
                  Nomor WhatsApp <span className="text-[#e08a98]">*</span>
                </label>
                <input
                  ref={addWhatsappRef}
                  type="text"
                  required
                  placeholder="contoh: 081234567890"
                  value={addForm.no_whatsapp}
                  onChange={(e) => setAddForm({ ...addForm, no_whatsapp: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#172230] border border-[#7b92ad]/25 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-[#a7c9f8] transition-colors"
                />
              </div>

              <div>
                <label className="block text-[11px] font-headline uppercase font-bold text-slate-300 mb-1">
                  Cabang Penempatan
                </label>
                <select
                  value={addForm.branch_id}
                  onChange={(e) => setAddForm({ ...addForm, branch_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#172230] border border-[#7b92ad]/25 text-white text-xs focus:outline-none focus:border-[#a7c9f8]"
                >
                  {branches.map((br) => (
                    <option key={br.id} value={br.id}>
                      {br.nama_cabang} ({br.kota})
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3 rounded-xl bg-[#172230] border border-[#7b92ad]/25 text-[11px] text-slate-300 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-[#a7c9f8]">
                  <span className="material-symbols-outlined text-[15px]">info</span>
                  <span>Informasi Password</span>
                </div>
                <p>
                  Admin akan membuat password sendiri melalui tautan undangan yang dikirimkan ke email admin tersebut (berlaku 24 jam).
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={addSubmitting}
                  className="px-5 py-2 rounded-xl bg-white text-neutral-900 font-headline font-black text-xs uppercase tracking-wider shadow-lg hover:bg-slate-200 transition-all cursor-pointer disabled:opacity-50"
                >
                  {addSubmitting ? 'Menyimpan...' : 'Simpan & Kirim Undangan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Edit Profil Admin */}
      {showEditModal && editingAdmin && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-[#1c2432] border border-white/20 p-6 text-white space-y-4 shadow-2xl animate-fadeSlide">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="font-headline font-black text-base uppercase">Edit Profil Admin</h3>
                <p className="text-[11px] text-slate-400">@{editingAdmin.username} ({editingAdmin.email})</p>
              </div>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {editError && (
              <div className="p-3 rounded-xl bg-[#28151a]/95 border border-[#c97885]/40 text-[#f0c4cb] text-xs">
                {editError}
              </div>
            )}

            <form noValidate onSubmit={handleEditSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-headline uppercase font-bold text-slate-300 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={editForm.full_name}
                  onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#131922] border border-white/15 text-white text-xs focus:outline-none focus:border-[#a7c9f8]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-headline uppercase font-bold text-slate-300 mb-1">
                  Alamat Email
                </label>
                <input
                  type="email"
                  required
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#131922] border border-white/15 text-white text-xs focus:outline-none focus:border-[#a7c9f8]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-headline uppercase font-bold text-slate-300 mb-1">
                  Nomor WhatsApp
                </label>
                <input
                  type="text"
                  required
                  value={editForm.no_whatsapp}
                  onChange={(e) => setEditForm({ ...editForm, no_whatsapp: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#131922] border border-white/15 text-white text-xs focus:outline-none focus:border-[#a7c9f8]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-headline uppercase font-bold text-slate-300 mb-1">
                  Cabang Penempatan
                </label>
                <select
                  value={editForm.branch_id}
                  onChange={(e) => setEditForm({ ...editForm, branch_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#131922] border border-white/15 text-white text-xs focus:outline-none focus:border-[#a7c9f8]"
                >
                  {branches.map((br) => (
                    <option key={br.id} value={br.id}>
                      {br.nama_cabang} ({br.kota})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="px-5 py-2 rounded-xl bg-white text-neutral-900 font-headline font-black text-xs uppercase tracking-wider shadow-lg hover:bg-slate-200 cursor-pointer disabled:opacity-50"
                >
                  {editSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Konfirmasi Ubah Status Aktif / Nonaktif */}
      {showConfirmModal && targetAdmin && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-sm rounded-2xl bg-[#1c2432] border border-white/20 p-6 text-white space-y-4 shadow-2xl text-center animate-fadeSlide">
            <div
              className={`w-12 h-12 rounded-2xl mx-auto flex items-center justify-center border shadow-lg ${
                targetAdmin.is_active
                  ? 'bg-[#28151a] text-[#e08a98] border-[#c97885]/40'
                  : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
              }`}
            >
              <span className="material-symbols-outlined text-[26px]">
                {targetAdmin.is_active ? 'person_off' : 'how_to_reg'}
              </span>
            </div>

            <div>
              <h3 className="font-headline font-black text-base uppercase text-white">
                {targetAdmin.is_active ? 'Nonaktifkan Akun Admin?' : 'Aktifkan Akun Admin?'}
              </h3>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                {targetAdmin.is_active
                  ? `Akun ${targetAdmin.full_name} (@${targetAdmin.username}) akan segera dinonaktifkan dan tidak bisa login ke dashboard.`
                  : `Akun ${targetAdmin.full_name} (@${targetAdmin.username}) akan kembali aktif dan dapat mengakses dashboard admin.`}
              </p>
            </div>

            <div className="flex items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowConfirmModal(false);
                  setTargetAdmin(null);
                }}
                disabled={statusSubmitting}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmStatus}
                disabled={statusSubmitting}
                className={`px-5 py-2 rounded-xl text-xs font-headline font-black uppercase tracking-wider shadow-lg cursor-pointer transition-all ${
                  targetAdmin.is_active
                    ? 'bg-[#9e3546] hover:bg-[#b03f52] border border-[#c97885]/40 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                } disabled:opacity-50`}
              >
                {statusSubmitting ? 'Memproses...' : targetAdmin.is_active ? 'Ya, Nonaktifkan' : 'Ya, Aktifkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
