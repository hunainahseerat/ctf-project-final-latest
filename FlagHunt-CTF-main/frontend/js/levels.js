/**
 * levelManager handles the progression and state of levels in the FlagHunt platform.
 */
const levelManager = {
    // We no longer use a single global key, we store progress INSIDE the user object in fh_users

    init() {
        // Migration/Initialization: Ensure current user has progress structure
        const storedUser = localStorage.getItem('fh_user');
        if (!storedUser) return;

        const user = JSON.parse(storedUser);
        if (!user.progress) {
            user.progress = {
                unlockedLevels: [1],
                completedQuizzes: [],
                completedLevels: [],
                scores: {}
            };
            this.saveProgress(user.progress);
        }
    },

    async getProgress() {
        const { ok, data } = await Auth.getUser();
        if (ok) {
            this.saveLocalProgress(data);
            return data;
        }

        // Fallback to local
        const storedUser = localStorage.getItem('fh_user');
        if (!storedUser) return { unlockedLevels: [1], completedQuizzes: [], score: 0 };
        return JSON.parse(storedUser).progress || { unlockedLevels: [1], completedQuizzes: [], score: 0 };
    },

    saveLocalProgress(progress) {
        const storedUser = localStorage.getItem('fh_user');
        if (!storedUser) return;
        const user = JSON.parse(storedUser);
        user.progress = progress;
        localStorage.setItem('fh_user', JSON.stringify(user));
    },

    async completeQuiz(quizName, score) {
        // Find which levelId this quiz corresponds to in challenges.json
        // Or handle it based on title map.
        // For now, many "quizzes" are just levels.

        // This logic will be handled by the backend submit-flag for flags,
        // but for Quizzes, we might need a /api/complete-quiz endpoint.

        // I'll add a generic progress update to backend or just use submit-flag.
        // Let's assume quizzes are verified on frontend and reported to backend score.
        const { ok, data } = await Auth.request('/api/update-progress', 'POST', { quizName, score });
        if (ok) {
            this.saveLocalProgress(data.progress);
        }
    },

    completeQuiz(quizName, score) {
        const progress = this.getProgress();
        if (!progress.completedQuizzes.includes(quizName)) {
            progress.completedQuizzes.push(quizName);
        }
        if (!progress.scores) progress.scores = {};
        progress.scores[quizName] = score;

        // Level 1: Beginner (3 modules)
        const level1Quizzes = ['phishing', 'malware', 'passwords'];
        const allLevel1Done = level1Quizzes.every(q => progress.completedQuizzes.includes(q));
        if (allLevel1Done && !progress.unlockedLevels.includes(2)) {
            progress.unlockedLevels.push(2);
        }

        // Level 2: Intermediate (3 modules)
        const level2Quizzes = ['webbasics', 'crypto', 'html'];
        const allLevel2Done = level2Quizzes.every(q => progress.completedQuizzes.includes(q));
        if (allLevel2Done && !progress.unlockedLevels.includes(3)) {
            progress.unlockedLevels.push(3);
        }

        // Level 3: Advanced (5 modules)
        const level3Quizzes = ['malware_adv', 'binary', 'forensics', 'linux', 'network'];
        const allLevel3Done = level3Quizzes.every(q => progress.completedQuizzes.includes(q));

        // Track Completed Levels for Certificates
        if (!progress.completedLevels) progress.completedLevels = [];
        if (allLevel1Done && !progress.completedLevels.includes(1)) progress.completedLevels.push(1);
        if (allLevel2Done && !progress.completedLevels.includes(2)) progress.completedLevels.push(2);
        if (allLevel3Done && !progress.completedLevels.includes(3)) progress.completedLevels.push(3);

        // LOG ACTIVITY TO GLOBAL APP STATE
        if (window.logActivity) {
            window.logActivity('Quiz Complete', `Completed ${quizName.toUpperCase()} with ${score}%`, score);
        }

        this.saveProgress(progress);
    },

    isQuizUnlocked(quizName) {
        // Phishing is the entry point
        if (quizName === 'phishing') return true;

        const progress = this.getProgress();
        const quizProgression = [
            'phishing', 'malware', 'passwords',      // L1
            'webbasics', 'crypto', 'html',           // L2
            'malware_adv', 'binary', 'forensics', 'linux', 'network' // L3
        ];

        const index = quizProgression.indexOf(quizName);
        if (index === -1) return false;

        // A quiz is unlocked if the PREVIOUS one is completed
        const prevQuiz = quizProgression[index - 1];
        return progress.completedQuizzes.includes(prevQuiz);
    },

    isLevelUnlocked(levelNumber) {
        if (levelNumber === 1) return true;
        const progress = this.getProgress();
        return progress.unlockedLevels.includes(levelNumber);
    },

    isQuizCompleted(quizName) {
        const progress = this.getProgress();
        return progress.completedQuizzes.includes(quizName);
    },

    showCompletionModal(quizName, score) {
        const progress = this.getProgress();

        // Define quiz progression
        const quizProgression = {
            'phishing': { next: 'Malware-Quiz.html', message: 'Beginner Module 1 Complete!' },
            'malware': { next: 'StrongPassword-Quiz.html', message: 'Beginner Module 2 Complete!' },
            'passwords': { next: 'SecurityLevels.html', message: 'LEVEL 1 COMPLETE! Intermediate Path Unlocked.' },
            'webbasics': { next: 'crypto.html', message: 'Intermediate Module 4 Complete!' },
            'crypto': { next: 'html-level.html', message: 'Intermediate Module 5 Complete!' },
            'html': { next: 'SecurityLevels.html', message: 'LEVEL 2 COMPLETE! Advanced Path Unlocked.' },
            'malware_adv': { next: 'BinaryExploitation level.html', message: 'Advanced Module 7 Complete!' },
            'binary': { next: 'DigitalForencis level.html', message: 'Advanced Module 8 Complete!' },
            'forensics': { next: 'Linux level.html', message: 'Advanced Module 9 Complete!' },
            'linux': { next: 'Network Security.html', message: 'Advanced Module 10 Complete!' },
            'network': { next: 'SecurityLevels.html', message: 'PATH COMPLETE! Master Certification Unlocked.' }
        };

        const quizInfo = quizProgression[quizName];
        if (!quizInfo) return;

        const nextUrl = quizInfo.next;
        const message = quizInfo.message;

        const modalHtml = `
            <div id="levelCompleteModal" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.9); display: flex; justify-content: center; align-items: center; z-index: 9999; backdrop-filter: blur(10px);">
                <div style="background: linear-gradient(135deg, #1a1f3a, #0d1117); border: 2px solid var(--accent); border-radius: 16px; padding: 50px; max-width: 500px; text-align: center; box-shadow: 0 0 50px rgba(0, 245, 255, 0.3);">
                    <div style="font-size: 80px; margin-bottom: 20px;">🏆</div>
                    <h2 style="color: var(--accent); margin-bottom: 15px;">Target Neutralized</h2>
                    <p style="color: white; margin-bottom: 10px;">${message}</p>
                    <p style="color: var(--text-muted); margin-bottom: 30px;">Score: ${score}%</p>
                    <div style="display: flex; flex-direction: column; gap: 12px;">
                        <button onclick="window.location.href='${nextUrl}'" class="cyber-btn-primary" style="width:100%;">CONTINUE MISSION</button>
                        <button onclick="window.location.href='SecurityLevels.html'" class="cyber-btn-secondary" style="width:100%;">RETURN TO BASE</button>
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHtml);
    }
};

// Initialize progress on page load
levelManager.init();
window.levelManager = levelManager;
