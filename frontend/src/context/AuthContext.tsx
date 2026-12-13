import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { ReactNode } from 'react';
import api from '../services/api';
import { setActiveUser, getActiveUser, clearActiveUser } from '../utils/authStorage';
import type { UserAccount } from '../utils/authStorage';

interface AuthContextType {
    user: UserAccount | null;
    loading: boolean;
    refresh: () => Promise<void>;
    login: (userData: any) => void;
    logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children, onNavigate }: { children: ReactNode; onNavigate: (page: string) => void }) {
    const [user, setUser] = useState<UserAccount | null>(getActiveUser);
    const [loading, setLoading] = useState(true);

    // Cek sesi saat halaman dimuat via GET /auth/me
    const refresh = useCallback(async () => {
        try {
            const res = await api.get('/auth/me');
            const userData = res.data.user;
            setActiveUser(userData);
            setUser(getActiveUser());
        } catch {
            // Sesi tidak valid atau belum login
            clearActiveUser();
            setUser(null);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        refresh();
    }, [refresh]);

    // Dengarkan event 401 dari interceptor axios: bersihkan sesi dan arahkan ke login
    useEffect(() => {
        const handleUnauthorized = () => {
            clearActiveUser();
            setUser(null);
            onNavigate('login');
        };
        window.addEventListener('auth:unauthorized', handleUnauthorized);
        return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
    }, [onNavigate]);

    const login = useCallback((userData: any) => {
        setActiveUser(userData);
        setUser(getActiveUser());
    }, []);

    const logout = useCallback(async () => {
        try {
            await api.post('/auth/logout');
        } catch {
            // Abaikan error jaringan saat logout
        }
        clearActiveUser();
        setUser(null);
        onNavigate('home');
    }, [onNavigate]);

    return (
        <AuthContext.Provider value={{ user, loading, refresh, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth(): AuthContextType {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider');
    return ctx;
}
