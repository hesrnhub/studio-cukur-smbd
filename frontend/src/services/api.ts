import axios from 'axios';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || '/api/v1',
    headers: {
        'Content-Type': 'application/json',
    },
    withCredentials: true, // Kirim cookie httpOnly session otomatis
    timeout: 10000,
});

// Response interceptor: tangani 401 (sesi berakhir) secara global
api.interceptors.response.use(
    (response) => response,
    (error) => {
        const url = error.config?.url || '';
        const isAuthCheckOrLogin = url.includes('/auth/me') || url.includes('/auth/login');
        if (error.response?.status === 401 && !isAuthCheckOrLogin) {
            localStorage.removeItem('studio_cukur_active_user');
            window.dispatchEvent(new CustomEvent('auth:unauthorized'));
        }
        return Promise.reject(error);
    }
);

export default api;
