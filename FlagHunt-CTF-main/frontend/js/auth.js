/**
 * auth.js - Global FlagHunt API Interface
 * Unifies authentication and CTF progress logic.
 */
const API_BASE = 'http://localhost:3000';

const Auth = {
    saveToken(token) {
        localStorage.setItem('fh_token', token);
    },
    getToken() {
        return localStorage.getItem('fh_token');
    },
    logout() {
        localStorage.removeItem('fh_token');
        localStorage.removeItem('fh_user');
        window.location.href = 'login.html';
    },
    async request(path, method = 'GET', body = null) {
        const headers = { 'Content-Type': 'application/json' };
        const token = this.getToken();
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const options = { method, headers };
        if (body) options.body = JSON.stringify(body);

        try {
            const response = await fetch(`${API_BASE}${path}`, options);
            const data = await response.json();

            if (response.status === 401 || response.status === 403) {
                this.logout();
            }

            return { ok: response.ok, status: response.status, data };
        } catch (err) {
            console.error('Auth Request Failure:', err);
            return { ok: false, status: 0, data: { message: `Communications Jammed: ${err.message}` } };
        }
    },

    async getUser() {
        return this.request('/api/progress');
    },

    async submitFlag(levelId, flag) {
        return this.request('/api/submit-flag', 'POST', { levelId, flag });
    }
};

// Auto-check authentication for protected pages
document.addEventListener('DOMContentLoaded', async () => {
    const publicPages = ['login.html', 'signup.html'];
    const currentPage = window.location.pathname.split('/').pop().toLowerCase();

    if (!Auth.getToken() && !publicPages.includes(currentPage) && currentPage !== '') {
        window.location.href = 'login.html';
        return;
    }

    if (Auth.getToken() && !publicPages.includes(currentPage)) {
        const { ok, data } = await Auth.getUser();
        if (ok) {
            localStorage.setItem('fh_user_progress', JSON.stringify(data));
        }
    }
});

window.Auth = Auth;
