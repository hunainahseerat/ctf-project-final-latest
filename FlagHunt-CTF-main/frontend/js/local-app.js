/**
 * MissionDB - A Virtual MongoDB Wrapper for FlagHunt
 * Handles persistent, structured data storage with a professional API.
 */
class MissionDB {
    static getCollection(name) {
        const key = `db_${name}`;
        let data = localStorage.getItem(key);

        // MIGRATION: If new DB is empty, check legacy fh_ keys
        if (!data) {
            const legacyKey = name === 'users' ? 'fh_users' : (name === 'notifications' ? 'fh_read_notifs' : null);
            if (legacyKey) {
                const legacyData = localStorage.getItem(legacyKey);
                if (legacyData) {
                    localStorage.setItem(key, legacyData);
                    data = legacyData;
                }
            }
        }

        return JSON.parse(data || '[]');
    }
    static saveCollection(name, data) {
        localStorage.setItem(`db_${name}`, JSON.stringify(data));
    }
    static findUser(email) {
        return this.getCollection('users').find(u => u.email.toLowerCase().trim() === email.toLowerCase().trim());
    }
    static saveUser(user) {
        const users = this.getCollection('users');
        const idx = users.findIndex(u => u.email === user.email);
        if (idx !== -1) users[idx] = user;
        else users.push(user);
        this.saveCollection('users', users);
    }
    static getAllUsers() {
        return this.getCollection('users');
    }
}

const APP_STATE = {
    currentUser: null,
    admins: [
        'hunainahseerat3344@gmail.com',
        'drinamullahkhan@gmail.com',
        'admin@flaghunt.com',
        'demo@flaghunt.com'
    ],
    notifications: [
        { id: 1, title: 'New Module Unlocked', text: 'Social Engineering 101 is now available.', time: '2 hours ago', read: false },
        { id: 2, title: 'System Warning', text: 'Unsuccessful login attempt detected from 192.168.1.5', time: '1 day ago', read: false },
        { id: 3, title: 'Championship', text: 'Global CTF qualifiers start in 3 days.', time: '2 days ago', read: false }
    ],
    avatars: [
        'https://api.dicebear.com/7.x/avataaars/svg?seed=Hacker1&backgroundColor=b6e3f4',
        'https://api.dicebear.com/7.x/avataaars/svg?seed=Cipher&backgroundColor=c0aede',
        'https://api.dicebear.com/7.x/avataaars/svg?seed=Neon&backgroundColor=ffdfbf',
        'https://api.dicebear.com/7.x/avataaars/svg?seed=Glitch&backgroundColor=d1d4f9',
        'https://api.dicebear.com/7.x/bottts/svg?seed=Bot1',
        'https://api.dicebear.com/7.x/bottts/svg?seed=Bot2'
    ]
};

// ==== INITIALIZATION ====
document.addEventListener('DOMContentLoaded', () => {
    checkAuth(); // FORCE REDIRECT FIRST
    initAuth();
    initNotifications();
    initProfile();
});

// ===== DASHBOARD RENDERING =====
async function renderDashboard() {
    const { ok, data: progress } = await Auth.getUser();
    if (!ok) return;

    // Update Welcome
    const user = JSON.parse(localStorage.getItem('fh_user'));
    const welcomeUser = document.getElementById('welcomeUser');
    if (welcomeUser) welcomeUser.textContent = user.name;

    // Render Stats
    const resultsBody = document.getElementById('resultsBody');
    const noData = document.getElementById('noData');
    if (!resultsBody) return;

    resultsBody.innerHTML = '';
    const activities = progress.completedQuizzes || [];

    if (activities.length === 0) {
        noData.style.display = 'block';
    } else {
        noData.style.display = 'none';
        activities.forEach((act, index) => {
            const row = `
                <tr>
                    <td>${index + 1}</td>
                    <td><span class="text-success"><i class="fas fa-check-circle"></i> COMPLETED</span></td>
                    <td>${act}</td>
                    <td><span style="color:var(--accent)">+100</span></td>
                    <td>${new Date().toLocaleDateString()}</td>
                    <td><span class="badge-unlocked">SYNCED</span></td>
                </tr>
            `;
            resultsBody.insertAdjacentHTML('beforeend', row);
        });
    }

    // Render Chart
    renderScoreChart(progress);
}

function renderScoreChart(progress) {
    const ctx = document.getElementById('scoreChart')?.getContext('2d');
    if (!ctx) return;

    if (window.myChart) window.myChart.destroy();

    window.myChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: (progress.completedQuizzes || []).map((_, i) => `Mission ${i + 1}`),
            datasets: [{
                label: 'Points Accumulation',
                data: (progress.completedQuizzes || []).map((_, i) => (i + 1) * 100),
                borderColor: '#9D4EDD',
                backgroundColor: 'rgba(157, 78, 221, 0.1)',
                tension: 0.4,
                fill: true
            }]
        },
        options: {
            responsive: true,
            plugins: { legend: { display: false } },
            scales: {
                y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' } },
                x: { grid: { display: false } }
            }
        }
    });
}

// Global init for components
document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.includes('Dashboard.html')) {
        renderDashboard();
    }
});

function checkAuth() {
    const isLoginPage = window.location.pathname.toLowerCase().includes('login.html');
    const isLoggedIn = localStorage.getItem('fh_user');
    const onDashboard = window.location.pathname.toLowerCase().includes('dashboard.html');

    if (!isLoggedIn && !isLoginPage) {
        window.location.href = 'login.html';
        return;
    }

    if (isLoggedIn && onDashboard) {
        const user = JSON.parse(isLoggedIn);
        if (!isSystemAdmin(user)) {
            alert('CRITICAL: Administrative Clearance Required.');
            window.location.href = 'CyberSecurity Awareness.html';
        }
    }
}

function isSystemAdmin(user) {
    if (!user || !user.email) return false;
    const email = user.email.toLowerCase().trim();
    // Check hardcoded list OR verified admin role in DB
    return APP_STATE.admins.includes(email) || user.role === 'admin' || user.isAdmin === true;
}

// ==== AUTHENTICATION ====
function initAuth() {
    const storedUser = localStorage.getItem('fh_user');
    const navRight = document.querySelector('.nav-right');

    if (storedUser) {
        APP_STATE.currentUser = JSON.parse(storedUser);

        if (navRight) {
            // Remove login button
            const loginBtn = document.getElementById('nav-login-btn');
            if (loginBtn) loginBtn.remove();

            let profileMenu = navRight.querySelector('.user-profile-menu');
            if (!profileMenu) {
                profileMenu = document.createElement('div');
                profileMenu.className = 'user-profile-menu';
                navRight.appendChild(profileMenu);
            }

            profileMenu.innerHTML = `
                <img src="${APP_STATE.currentUser.avatar || 'https://ui-avatars.com/api/?name=User'}" class="profile-img-mini" alt="User">
                <span class="profile-name">${APP_STATE.currentUser.name}</span>
                <i class="fas fa-chevron-down" style="font-size: 10px; color: var(--text-muted);"></i>
                <div class="profile-menu-dropdown">
                    <a href="#" class="menu-item" onclick="showProfileStats(); return false;">
                        <i class="fas fa-user-circle"></i> My Profile
                    </a>
                    ${isSystemAdmin(APP_STATE.currentUser) ?
                    `<a href="Dashboard.html" class="menu-item"><i class="fas fa-terminal"></i> Admin Console</a>` : ''}
                    <a href="#" class="menu-item logout" onclick="logout(); return false;">
                        <i class="fas fa-sign-out-alt"></i> Terminate Session
                    </a>
                </div>
            `;

            profileMenu.onclick = function (e) {
                const dropdown = this.querySelector('.profile-menu-dropdown');
                dropdown.classList.toggle('active');
                e.stopPropagation();
            };

            // Close dropdown when clicking outside
            document.addEventListener('click', () => {
                const dropdown = profileMenu.querySelector('.profile-menu-dropdown');
                if (dropdown) dropdown.classList.remove('active');
            });
        }

        // Hide login section if on home page
        const loginSection = document.getElementById('login');
        if (loginSection) loginSection.style.display = 'none';

    } else {
        if (navRight) {
            const profileMenu = navRight.querySelector('.user-profile-menu');
            if (profileMenu) profileMenu.remove();
        }
    }
}

async function handleLogin(forceAdmin = false) {
    const email = document.getElementById('email').value.toLowerCase().trim();
    const password = document.getElementById('password').value;
    const status = document.getElementById('loginStatus');

    if (!email || !password) {
        status.innerHTML = '<span style="color:var(--danger)">DIRECTIVE MISSING: Input credentials.</span>';
        return;
    }

    status.innerHTML = '<span style="color:var(--highlight)">UPLINKING TO MISSION_DB... <i class="fas fa-circle-notch fa-spin"></i></span>';

    try {
        const { ok, data } = await Auth.request('/login', 'POST', { email, password });

        if (ok) {
            Auth.saveToken(data.token);
            // Apply Administrative Clearance if requested/authorized
            if (forceAdmin) {
                data.user.isAdmin = true;
                data.user.role = 'admin';
            }
            localStorage.setItem('fh_user', JSON.stringify(data.user));
            APP_STATE.currentUser = data.user;

            status.innerHTML = '<span style="color:var(--success)">ACCESS GRANTED. INITIALIZING AGENT UPLINK...</span>';

            setTimeout(() => {
                if (isSystemAdmin(data.user)) {
                    window.location.href = 'Dashboard.html';
                } else {
                    window.location.href = 'CyberSecurity Awareness.html';
                }
            }, 1000);
        } else {
            status.innerHTML = `<span style="color:var(--danger)">${data.message || 'ACCESS DENIED.'}</span>`;
        }
    } catch (err) {
        status.innerHTML = `<span style="color:var(--danger)">CONNECTION ERROR: ${err.message}</span>`;
    }
}

function logout() {
    if (confirm('TERMINATE_SESSION: Are you sure you want to log out?')) {
        localStorage.removeItem('fh_user');
        window.location.href = 'login.html';
    }
}

// ==== ACTIVITY LOGGING ====
function logActivity(action, details, score = 0) {
    if (!APP_STATE.currentUser) return;

    const activity = {
        action,
        details,
        score,
        timestamp: new Date().toISOString()
    };

    // Update local state
    if (!APP_STATE.currentUser.history) APP_STATE.currentUser.history = [];
    APP_STATE.currentUser.history.unshift(activity); // Add to top

    // Update stats
    if (!APP_STATE.currentUser.stats) APP_STATE.currentUser.stats = { level: 1, score: 0 };
    APP_STATE.currentUser.stats.score += score;

    // Save to localStorage
    localStorage.setItem('fh_user', JSON.stringify(APP_STATE.currentUser));
}

// ==== DASHBOARD LOGIC ====
function renderDashboard() {
    if (!APP_STATE.currentUser) {
        // Redirect if not logged in
        window.location.href = 'CyberSecurity Awareness.html';
        return;
    }

    const user = APP_STATE.currentUser;
    const history = user.history || [];

    // 1. Update Welcome
    const welcomeUser = document.getElementById('welcomeUser');
    if (welcomeUser) welcomeUser.textContent = user.name;

    // 2. Render Chart
    renderChart(history);

    // 3. Render Admin Directory & Analytics (Simulation) - PROTECTED
    const adminDirectory = document.getElementById('admin-directory');
    if (adminDirectory) {
        if (isSystemAdmin(user)) {
            adminDirectory.style.display = 'block';
            renderAdminDirectory();
            renderGlobalAnalytics(); // New analytics view
        } else {
            adminDirectory.style.display = 'none';
            adminDirectory.innerHTML = '';
        }
    }

    // 4. Render Table
    renderTable(history);
}

function renderTable(history) {
    const tbody = document.getElementById('resultsBody');
    const noData = document.getElementById('noData');

    if (tbody) {
        tbody.innerHTML = '';
        if (history.length === 0) {
            if (noData) noData.style.display = 'block';
        } else {
            if (noData) noData.style.display = 'none';
            history.forEach((item, idx) => {
                const tr = document.createElement('tr');
                const date = new Date(item.timestamp).toLocaleString();
                tr.innerHTML = `
                    <td>${history.length - idx}</td>
                    <td style="color:var(--accent); font-weight:bold;">${item.action}</td>
                    <td>${item.details}</td>
                    <td>${item.score > 0 ? '+' + item.score : '-'}</td>
                    <td>${date}</td>
                    <td><span class="badge ${item.score > 0 ? 'success' : 'neutral'}">${item.score > 0 ? 'COMPLETE' : 'LOG'}</span></td>
                `;
                tbody.appendChild(tr);
            });
        }
    }
}

function renderGlobalAnalytics() {
    const allUsers = MissionDB.getAllUsers();
    let totalModules = 0;
    let advancedAgents = 0;

    allUsers.forEach(u => {
        const prog = u.progress || { completedQuizzes: [], unlockedLevels: [1] };
        totalModules += prog.completedQuizzes.length;
        if (prog.unlockedLevels.includes(3)) advancedAgents++;
    });

    const analyticsHTML = `
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 15px; margin-bottom: 25px;">
            <div style="background: rgba(0, 245, 255, 0.05); border: 1px solid rgba(0, 245, 255, 0.2); padding: 15px; border-radius: 8px; text-align: center;">
                <div style="font-size: 10px; color: #888; text-transform: uppercase; letter-spacing: 1px;">TOTAL AGENTS</div>
                <div style="font-size: 24px; color: var(--accent); font-weight: bold; margin-top: 5px;">${allUsers.length}</div>
            </div>
            <div style="background: rgba(0, 255, 127, 0.05); border: 1px solid rgba(0, 255, 127, 0.2); padding: 15px; border-radius: 8px; text-align: center;">
                <div style="font-size: 10px; color: #888; text-transform: uppercase; letter-spacing: 1px;">MODULES COMPLETED</div>
                <div style="font-size: 24px; color: #00ff7f; font-weight: bold; margin-top: 5px;">${totalModules}</div>
            </div>
            <div style="background: rgba(255, 152, 0, 0.05); border: 1px solid rgba(255, 152, 0, 0.2); padding: 15px; border-radius: 8px; text-align: center;">
                <div style="font-size: 10px; color: #888; text-transform: uppercase; letter-spacing: 1px;">LEVEL 3 CLEARANCE</div>
                <div style="font-size: 24px; color: #ff9800; font-weight: bold; margin-top: 5px;">${advancedAgents}</div>
            </div>
        </div>
    `;

    // Inject into the Dashboard's analytics container if it exists
    const container = document.getElementById('global-analytics-container');
    if (container) container.innerHTML = analyticsHTML;
}

function renderAdminDirectory() {
    const tbody = document.getElementById('adminUsersBody');
    if (!tbody) return;

    const allUsers = MissionDB.getAllUsers();

    tbody.innerHTML = allUsers.map((u, idx) => {
        const prog = u.progress || { unlockedLevels: [1], completedQuizzes: [] };
        const maxLevel = Math.max(...prog.unlockedLevels);
        const status = u.lastLogin && (Date.now() - new Date(u.lastLogin).getTime() < 3600000) ? 'ACTIVE' : 'OFFLINE';

        return `
            <tr>
                <td>AGENT_${1000 + idx}</td>
                <td>
                    <div style="display:flex; align-items:center; gap:10px;">
                        <img src="${u.avatar}" style="width:24px; height:24px; border-radius:50%;">
                        <span>${u.name}</span>
                    </div>
                </td>
                <td><span class="badge ${maxLevel === 3 ? 'success' : 'neutral'}">LVL ${maxLevel}</span></td>
                <td>${u.stats?.score || 0} XP</td>
                <td style="font-size:11px;">${u.lastLogin ? new Date(u.lastLogin).toLocaleDateString() : 'NEVER'}</td>
                <td><span style="color:${status === 'ACTIVE' ? '#00ff7f' : '#888'}; font-size:11px; font-weight:bold;">${status}</span></td>
            </tr>
        `;
    }).join('');

    // Activity search integration
    const searchInput = document.getElementById('agentSearch');
    if (searchInput) {
        searchInput.oninput = function () {
            const term = this.value.toLowerCase();
            const rows = tbody.querySelectorAll('tr');
            rows.forEach(row => {
                row.style.display = row.textContent.toLowerCase().includes(term) ? '' : 'none';
            });
        };
    }
}

function renderChart(history) {
    const ctx = document.getElementById('scoreChart');
    if (!ctx) return;

    // Process data: Group scores by day
    const days = {};
    history.forEach(h => {
        if (h.score > 0) {
            const date = new Date(h.timestamp).toLocaleDateString();
            days[date] = (days[date] || 0) + h.score;
        }
    });

    const labels = Object.keys(days).slice(-7); // Last 7 active days
    const data = Object.values(days).slice(-7);

    new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Points Earned',
                data: data,
                backgroundColor: 'rgba(0, 245, 255, 0.5)',
                borderColor: '#00F5FF',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            scales: {
                y: { beginAtZero: true, grid: { color: '#2b3b55' } },
                x: { grid: { display: false } }
            },
            plugins: {
                legend: { display: false }
            }
        }
    });
}


// ==== NOTIFICATIONS ====
function initNotifications() {
    const bell = document.querySelector('.notification-icon');
    const badge = document.querySelector('.notification-badge');
    const panel = document.querySelector('.notifications-panel');
    const list = document.querySelector('.notifications-list');

    // Load read state
    const readIds = JSON.parse(localStorage.getItem('fh_read_notifs') || '[]');

    // Update count
    const unreadCount = APP_STATE.notifications.filter(n => !readIds.includes(n.id)).length;
    if (badge) {
        badge.textContent = unreadCount;
        badge.style.display = unreadCount > 0 ? 'block' : 'none';
    }

    // Render list
    if (list) {
        list.innerHTML = APP_STATE.notifications.map(n => `
            <div class="notification-item ${readIds.includes(n.id) ? '' : 'unread'}" onclick="markRead(${n.id})">
                <div class="notification-title">${n.title}</div>
                <div class="notification-text">${n.text}</div>
                <div class="notification-time">${n.time}</div>
            </div>
        `).join('');
    }

    // Toggle Panel
    if (bell) {
        bell.addEventListener('click', (e) => {
            e.stopPropagation();
            if (panel) panel.classList.toggle('active');
        });
    }

    document.addEventListener('click', () => {
        if (panel) panel.classList.remove('active');
    });

    if (panel) panel.addEventListener('click', e => e.stopPropagation());
}

window.markRead = function (id) {
    const readIds = JSON.parse(localStorage.getItem('fh_read_notifs') || '[]');
    if (!readIds.includes(id)) {
        readIds.push(id);
        localStorage.setItem('fh_read_notifs', JSON.stringify(readIds));
        initNotifications();
    }
};

// ==== PROFILE & STATS ====
function initProfile() {
    const profileImg = document.querySelector('.user-profile img');
    const profileContainer = document.querySelector('.user-profile');

    if (APP_STATE.currentUser && profileImg) {
        profileImg.src = APP_STATE.currentUser.avatar || APP_STATE.avatars[0];
        profileContainer.addEventListener('click', showProfileStats);
    }
}

function showProfileStats() {
    const user = APP_STATE.currentUser;
    if (!user) return;

    const progress = (typeof levelManager !== 'undefined') ? levelManager.getProgress() : { completedQuizzes: [], completedLevels: [] };
    const completedCount = progress.completedQuizzes?.length || 0;
    const certsCount = progress.completedLevels?.length || 0;

    // Build History List for Modal
    const historyList = (user.history || []).slice(0, 8).map(h =>
        `<div style="font-size:11px; border-bottom:1px solid #222; padding:8px 0; display:flex; justify-content:space-between;">
            <span><i class="fas fa-chevron-right" style="font-size:8px; color:var(--accent); margin-right:5px;"></i> ${h.action.toUpperCase()}</span>
            <span style="color:#888;">${new Date(h.timestamp).toLocaleString([], { hour: '2-digit', minute: '2-digit' })}</span>
         </div>`
    ).join('') || '<div style="color:#666; font-style:italic; padding:10px 0;">No logs found.</div>';

    const modalHTML = `
        <div class="modal active" id="profile-modal" style="max-width: 400px; border-radius: 28px; background: #202124; border: 1px solid #3c4043; padding: 20px; font-family: 'Roboto', sans-serif; position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); z-index: 10001;">
            <div style="display: flex; justify-content: flex-end; margin-top: -10px; margin-right: -10px;">
                <button onclick="document.getElementById('profile-modal').remove(); document.querySelector('.modal-overlay.temp').remove();" style="background: none; border: none; color: #e8eaed; font-size: 20px; cursor: pointer;">&times;</button>
            </div>
            
            <div style="text-align: center; margin-bottom: 20px;">
                <div style="color: #bdc1c6; font-size: 14px; margin-bottom: 20px;">${user.email}</div>
                
                <div style="position: relative; display: inline-block; margin-bottom: 15px;">
                    <img id="modalAvatar" src="${user.avatar}" style="width: 80px; height: 80px; border-radius: 50%; object-fit: cover;">
                    <div onclick="document.getElementById('avatarInput').click()" style="position: absolute; bottom: 0; right: 0; background: #3c4043; width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 1px solid #202124; cursor: pointer;">
                        <i class="fas fa-camera" style="font-size: 12px; color: #e8eaed;"></i>
                    </div>
                </div>
                <input type="file" id="avatarInput" style="display: none;" accept="image/*" onchange="handleAvatarUpload(this)">
                
                <div style="color: #e8eaed; font-size: 22px; font-family: 'Google Sans', 'Roboto', sans-serif; margin-bottom: 20px;">Hi, ${user.name}!</div>
                
                <button class="cyber-btn-secondary" onclick="window.location.href='Profile.html'" style="background: none; border: 1px solid #5f6368; color: var(--accent); border-radius: 20px; padding: 8px 24px; font-size: 14px; margin-bottom: 20px; cursor: pointer;">Manage your FlagHunt Identity</button>
            </div>
            
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 20px; border-top: 1px solid #3c4043; padding-top: 20px;">
                <div style="background: #2e2f33; border-radius: 12px 4px 4px 12px; padding: 15px; display: flex; align-items: center; gap: 12px; cursor: pointer;">
                    <div style="width: 32px; height: 32px; border-radius: 50%; border: 1px solid #5f6368; display: flex; align-items: center; justify-content: center;">
                        <i class="fas fa-plus" style="color: #8ab4f8; font-size: 14px;"></i>
                    </div>
                    <div style="color: #e8eaed; font-size: 14px; font-weight: 500;">Add profile</div>
                </div>
                
                <div onclick="logout()" style="background: #2e2f33; border-radius: 4px 12px 12px 4px; padding: 15px; display: flex; align-items: center; gap: 12px; cursor: pointer;">
                    <i class="fas fa-sign-out-alt" style="color: #e8eaed; font-size: 18px;"></i>
                    <div style="color: #e8eaed; font-size: 14px; font-weight: 500;">Sign out</div>
                </div>
            </div>
            
            <div style="display: flex; justify-content: center; gap: 15px; margin-top: 20px; font-size: 12px; color: #bdc1c6;">
                <span>Privacy Policy</span>
                <span>&bull;</span>
                <span>Terms of Service</span>
            </div>
        </div>
        <div class="modal-overlay active temp" onclick="document.getElementById('profile-modal').remove(); this.remove();" style="backdrop-filter: blur(5px); position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); z-index: 10000;"></div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);
}

// ==== AVATAR UPLOAD ====
window.handleAvatarUpload = function (input) {
    const file = input.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function (e) {
        const base64 = e.target.result;

        // Update Modal
        const modalImg = document.getElementById('modalAvatar');
        if (modalImg) modalImg.src = base64;

        // Update Mini Profile
        const miniImg = document.querySelector('.profile-img-mini');
        if (miniImg) miniImg.src = base64;

        // Save to Database
        const user = APP_STATE.currentUser;
        user.avatar = base64;

        localStorage.setItem('fh_user', JSON.stringify(user));

        // Sync to "Global Database"
        const allUsers = JSON.parse(localStorage.getItem('fh_users') || '[]');
        const updatedUsers = allUsers.map(u => u.email === user.email ? user : u);
        localStorage.setItem('fh_users', JSON.stringify(updatedUsers));

        logActivity('Profile Update', 'Avatar successfully updated and synced.', 0);
    };
    reader.readAsDataURL(file);
};

// Global reveal
window.logActivity = logActivity;

// ==== ACCESS MACHINES ====
function initAccessMachine() {
    const btn = document.querySelector('.access-machines-btn');
    if (!btn) return;

    btn.addEventListener('click', () => {
        // Create the boot sequence overlay
        const overlay = document.createElement('div');
        overlay.id = 'boot-overlay';
        overlay.innerHTML = `
            <div style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 400px; font-family: 'Courier New', monospace;">
                <div style="margin-bottom: 10px; color: var(--accent);">ESTABLISHING SECURE TUNNEL...</div>
                <div class="progress-bar">
                    <div class="progress-fill" id="boot-progress"></div>
                </div>
                <div id="boot-log" style="height: 100px; overflow: hidden; font-size: 12px; color: var(--text-muted); margin-top: 10px;"></div>
            </div>
        `;
        overlay.classList.add('modal-overlay');
        overlay.classList.add('active');
        document.body.appendChild(overlay);

        // Run simulation
        const log = document.getElementById('boot-log');
        const progress = document.getElementById('boot-progress');
        const logs = [
            "Initializing handshake...",
            "Verifying keys...",
            "Allocating virtual memory...",
            "Mounting file system...",
            "Starting services...",
            "Connection established."
        ];

        let i = 0;
        const interval = setInterval(() => {
            if (i >= logs.length) {
                clearInterval(interval);
                progress.style.width = "100%";
                setTimeout(() => {
                    log.innerHTML += `<div style="color: lime;">>> SUITE READY. LAUNCHING...</div>`;
                    setTimeout(() => {
                        window.location.href = 'SecurityLevels.html?machine=active';
                    }, 800);
                }, 500);
                return;
            }
            log.innerHTML += `<div>> ${logs[i]}</div>`;
            log.scrollTop = log.scrollHeight;
            progress.style.width = `${((i + 1) / logs.length) * 100}%`;
            i++;
        }, 600);
    });
}


function updateUIForLoggedUser() {
    // Only used to update nav states if needed
}

