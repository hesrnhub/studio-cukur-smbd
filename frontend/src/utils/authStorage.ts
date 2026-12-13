// Cache ringan untuk data user dari /auth/me
// Tidak menyimpan token atau password — autentikasi via httpOnly cookie

export interface UserAccount {
    id?: number | string;
    fullName: string;
    phone: string;
    email: string;
    role: string;
    isOwner?: boolean;
    branchId?: string | null;
    [key: string]: any;
}

const CURRENT_USER_KEY = 'studio_cukur_active_user';

export function setActiveUser(user: any): void {
    // Simpan hanya data profil (tanpa password/token)
    const safe = {
        id: user.id,
        fullName: user.fullName || user.full_name || user.name || '',
        email: user.email || '',
        phone: user.phone || user.no_whatsapp || '',
        role: user.role || 'User',
        isOwner: Boolean(user.is_owner ?? user.isOwner),
        branchId: user.branch_id ?? user.branchId ?? null,
    };
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(safe));
}

export function getActiveUser(): UserAccount | null {
    try {
        const raw = localStorage.getItem(CURRENT_USER_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
            const fullName = parsed.fullName || parsed.full_name || parsed.name || (parsed.email ? parsed.email.split('@')[0] : '');
            return {
                ...parsed,
                fullName,
                email: parsed.email || '',
                phone: parsed.phone || parsed.no_whatsapp || '',
                role: parsed.role || 'User',
            };
        }
        return null;
    } catch {
        return null;
    }
}

export function clearActiveUser(): void {
    localStorage.removeItem(CURRENT_USER_KEY);
}
