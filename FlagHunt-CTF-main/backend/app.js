const express = require('express');
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const fs = require('fs');

dotenv.config();

const app = express();
app.use(express.json());
app.use(cors());

// Logging Middleware
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
});

// JSON Storage Path
const DB_PATH = path.join(__dirname, 'db.json');

// Initialize JSON state if not exists or if we're "leaving the database thing"
const initJSONState = () => {
    if (!fs.existsSync(DB_PATH)) {
        fs.writeFileSync(DB_PATH, JSON.stringify({ users: [], progress: {} }, null, 2));
    }
};
initJSONState();

const readJSON = () => JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
const writeJSON = (data) => fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));

// Serve static files from the frontend directory
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// Default Route: Serve login.html
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'frontend', 'login.html'));
});

// Connect to MongoDB (Optional Fallback)
const mongoURI = process.env.MONGO_URI;
if (mongoURI) {
    mongoose.connect(mongoURI)
        .then(() => console.log('Connected to MongoDB successfully!'))
        .catch(err => console.log('DB Connection Error:', err));
} else {
    console.log('No MONGO_URI provided. Using local JSON storage.');
}

// Student Schema (for MongoDB)
const StudentSchema = new mongoose.Schema({
    name: String,
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    progress: { type: Object, default: { unlockedLevels: [1], completedQuizzes: [], score: 0 } }
});

const Student = mongoose.models.Student || mongoose.model('Student', StudentSchema);

// Middleware for JWT Verification
const verifyToken = (req, res, next) => {
    const token = req.headers['authorization']?.split(' ')[1];
    if (!token) return res.status(403).json({ message: 'No token provided' });

    jwt.verify(token, process.env.JWT_SECRET || 'flaghunt_secret_key_2025', (err, decoded) => {
        if (err) return res.status(401).json({ message: 'Unauthorized' });
        req.userId = decoded.id;
        next();
    });
};

// Auth Routes
app.post('/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;
        const hashedPassword = await bcrypt.hash(password, 10);

        if (mongoURI) {
            const existing = await Student.findOne({ email });
            if (existing) return res.status(400).json({ message: 'Email already registered' });
            const student = new Student({ name, email, password: hashedPassword });
            await student.save();
        } else {
            const db = readJSON();
            if (db.users.find(u => u.email === email)) return res.status(400).json({ message: 'Email already registered' });
            db.users.push({ id: Date.now().toString(), name, email, password: hashedPassword, progress: { unlockedLevels: [1], completedQuizzes: [], score: 0 } });
            writeJSON(db);
        }

        res.status(201).json({ message: 'Student registered successfully!' });
    } catch (err) {
        res.status(500).json({ message: 'Error: ' + err.message });
    }
});

app.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        let user;

        if (mongoURI) {
            user = await Student.findOne({ email });
        } else {
            user = readJSON().users.find(u => u.email === email);
        }

        if (!user) return res.status(400).json({ message: 'Invalid email or password' });

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(400).json({ message: 'Invalid email or password' });

        const token = jwt.sign({ id: user._id || user.id }, process.env.JWT_SECRET || 'flaghunt_secret_key_2025', { expiresIn: '1h' });
        res.json({ message: 'Login successful', token, user: { name: user.name, email: user.email, progress: user.progress } });
    } catch (err) {
        res.status(500).json({ message: 'Error: ' + err.message });
    }
});

// CTF Progress Routes
app.get('/api/progress', verifyToken, async (req, res) => {
    try {
        let user;
        if (mongoURI) {
            user = await Student.findById(req.userId);
        } else {
            user = readJSON().users.find(u => u.id === req.userId);
        }
        res.json(user.progress);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.post('/api/submit-flag', verifyToken, async (req, res) => {
    try {
        const { flag, levelId } = req.body;
        const challengesPath = path.join(__dirname, '..', 'challenges.json');
        const challenges = JSON.parse(fs.readFileSync(challengesPath, 'utf8'));
        const level = challenges.levels.find(l => l.id === levelId);

        if (!level) {
            return res.status(404).json({ message: 'Level not found' });
        }

        if (level.flag === flag) {
            if (mongoURI) {
                const user = await Student.findById(req.userId);
                if (!user.progress.completedQuizzes.includes(level.title)) {
                    user.progress.completedQuizzes.push(level.title);
                    user.progress.score += level.points;
                    const nextLevelId = levelId + 1;
                    if (!user.progress.unlockedLevels.includes(nextLevelId)) {
                        user.progress.unlockedLevels.push(nextLevelId);
                    }
                    await user.save();
                }
                return res.json({ success: true, message: 'Correct Flag!', progress: user.progress });
            } else {
                const db = readJSON();
                const user = db.users.find(u => u.id === req.userId);
                if (!user.progress.completedQuizzes.includes(level.title)) {
                    user.progress.completedQuizzes.push(level.title);
                    user.progress.score += level.points;
                    const nextLevelId = levelId + 1;
                    if (!user.progress.unlockedLevels.includes(nextLevelId)) {
                        user.progress.unlockedLevels.push(nextLevelId);
                    }
                    writeJSON(db);
                }
                return res.json({ success: true, message: 'Correct Flag!', progress: user.progress });
            }
        } else {
            return res.status(400).json({ success: false, message: 'Incorrect Flag' });
        }
    } catch (err) {
        console.error('Submit Flag Error:', err);
        res.status(500).json({ message: 'Internal Server Error' });
    }
});

app.post('/api/update-progress', verifyToken, async (req, res) => {
    const { quizName, score } = req.body;
    try {
        if (mongoURI) {
            const user = await Student.findById(req.userId);
            if (!user.progress.completedQuizzes.includes(quizName)) {
                user.progress.completedQuizzes.push(quizName);
                user.progress.score += (score / 10); // Generic point calculation
                await user.save();
            }
            res.json({ success: true, progress: user.progress });
        } else {
            const db = readJSON();
            const user = db.users.find(u => u.id === req.userId);
            if (!user.progress.completedQuizzes.includes(quizName)) {
                user.progress.completedQuizzes.push(quizName);
                user.progress.score += (score / 10);
                writeJSON(db);
            }
            res.json({ success: true, progress: user.progress });
        }
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});