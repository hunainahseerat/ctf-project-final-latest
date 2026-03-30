const Navbar = {
    inject() {
        // Prevent duplicate injection
        if (document.querySelector('.main-navbar')) return;

        const header = document.querySelector('header');
        if (!header) return;

        header.innerHTML = `
        <nav class="main-navbar" style="width: 100%; display: flex; justify-content: space-between; align-items: center;">
            <div style="display: flex; align-items: center; gap: 40px;">
                <a href="CyberSecurity Awareness.html" class="nav-brand">
                    <i class="fas fa-flag-checkered" style="font-size: 24px;"></i>
                    FlagHunt
                </a>
                <div class="nav-links">
                    <a href="Dashboard.html" class="nav-item">Dashboard</a>
                    <a href="SecurityLevels.html" class="nav-item">Practice</a>
                    <a href="Awareness.html" class="nav-item">Learn</a>
                </div>
            </div>
            <div class="nav-right">
                <div id="user-display" style="cursor:pointer; display: flex; align-items: center; gap: 10px;">
                    <i class="fas fa-user-circle" style="font-size: 20px; color: var(--primary);"></i>
                    <span id="nav-username">Agent</span>
                </div>
                <button class="cyber-btn" onclick="Auth.logout()" style="padding: 5px 15px; font-size: 12px; border-radius: 4px;">Logout</button>
            </div>
        </nav>
        `;

        this.updateUserDisplay();
    },

    updateUserDisplay() {
        const userStr = localStorage.getItem('fh_user');
        if (userStr) {
            try {
                const user = JSON.parse(userStr);
                const nameEl = document.getElementById('nav-username');
                if (nameEl) {
                    nameEl.textContent = user.name || 'Agent';
                    // Truncation handled by CSS #nav-username
                }
            } catch (e) {
                console.error("Error parsing user data:", e);
            }
        }
    }
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => Navbar.inject());
} else {
    Navbar.inject();
}

window.Navbar = Navbar;
