const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());

// Serve static files from current directory
app.use(express.static(__dirname));

// In-memory database (in production, use a real database)
const users = new Map();

// Serve the main HTML file
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// API Routes

// Register a new user
app.post('/api/register', (req, res) => {
    const { code, role, name, address, partnerName, ceremonyId } = req.body;
    
    if (!code || !role || !name || !address || !partnerName) {
        return res.status(400).json({ success: false, message: 'Missing required fields' });
    }
    
    const userData = {
        code,
        role,
        name,
        address,
        partnerName,
        ceremonyId,
        partnerCode: null,
        answers: [],
        completed: false,
        failed: false,
        createdAt: new Date()
    };
    
    users.set(code, userData);
    
    console.log(`✅ User registered: ${name} (${role}) with code ${code}`);
    
    res.json({ success: true, message: 'User registered successfully', code });
});

// Get user by code
app.get('/api/user/:code', (req, res) => {
    const { code } = req.params;
    const user = users.get(code);
    
    if (!user) {
        return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    res.json({ success: true, user });
});

// Link two users (partners)
app.post('/api/link', (req, res) => {
    const { code1, code2 } = req.body;
    
    const user1 = users.get(code1);
    const user2 = users.get(code2);
    
    if (!user1 || !user2) {
        return res.status(404).json({ success: false, message: 'One or both users not found' });
    }
    
    // Check if they're different roles
    if (user1.role === user2.role) {
        return res.status(400).json({ success: false, message: 'Both users have the same role' });
    }
    
    // Link them
    user1.partnerCode = code2;
    user2.partnerCode = code1;
    
    users.set(code1, user1);
    users.set(code2, user2);
    
    console.log(`💑 Users linked: ${user1.name} and ${user2.name}`);
    
    res.json({ success: true, message: 'Users linked successfully' });
});

// Submit answers
app.post('/api/submit-answers', (req, res) => {
    const { code, answers } = req.body;
    
    const user = users.get(code);
    
    if (!user) {
        return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    user.answers = answers;
    user.completed = true;
    users.set(code, user);
    
    console.log(`✍️  ${user.name} completed their answers`);
    
    res.json({ success: true, message: 'Answers submitted successfully' });
});

// Check if both users completed
app.get('/api/check-completion/:code1/:code2', (req, res) => {
    const { code1, code2 } = req.params;
    
    const user1 = users.get(code1);
    const user2 = users.get(code2);
    
    if (!user1 || !user2) {
        return res.status(404).json({ success: false, message: 'Users not found' });
    }
    
    const bothCompleted = user1.completed && user2.completed;
    
    if (bothCompleted) {
        console.log(`💒 Both partners completed! Certificate ready for ${user1.name} and ${user2.name}`);
    }
    
    res.json({
        success: true,
        bothCompleted,
        user1: {
            name: user1.name,
            role: user1.role,
            address: user1.address,
            completed: user1.completed,
            failed: user1.failed
        },
        user2: {
            name: user2.name,
            role: user2.role,
            address: user2.address,
            completed: user2.completed,
            failed: user2.failed
        }
    });
});

// Mark ceremony as failed
app.post('/api/fail-ceremony', (req, res) => {
    const { code } = req.body;
    
    const user = users.get(code);
    
    if (!user) {
        return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    user.failed = true;
    users.set(code, user);
    
    // Also mark partner as failed
    if (user.partnerCode) {
        const partner = users.get(user.partnerCode);
        if (partner) {
            partner.failed = true;
            users.set(user.partnerCode, partner);
        }
    }
    
    console.log(`💔 Ceremony failed for ${user.name}`);
    
    res.json({ success: true, message: 'Ceremony marked as failed' });
});

// Get all active ceremonies (for debugging)
app.get('/api/ceremonies', (req, res) => {
    const ceremonies = Array.from(users.values());
    res.json({ success: true, count: ceremonies.length, ceremonies });
});

// Clear all data (for testing)
app.post('/api/clear', (req, res) => {
    users.clear();
    console.log('🗑️  All data cleared');
    res.json({ success: true, message: 'All data cleared' });
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({ success: true, message: 'Server is running', timestamp: new Date() });
});

// Start server
app.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════════════════╗
║       💑 Our Weddings Server Started! 💒         ║
╚═══════════════════════════════════════════════════╝

🌐 Server running on: http://localhost:${PORT}
📱 Open in browser: http://localhost:${PORT}

API endpoints:
  ✅ POST /api/register          - Register new user
  👤 GET  /api/user/:code        - Get user by code
  🔗 POST /api/link              - Link two partners
  📝 POST /api/submit-answers    - Submit ceremony answers
  ⏱️  GET  /api/check-completion  - Check if both completed
  ❌ POST /api/fail-ceremony     - Mark ceremony as failed
  📋 GET  /api/ceremonies        - View all ceremonies
  🗑️  POST /api/clear             - Clear all data
  💚 GET  /api/health            - Health check

Ready to create beautiful weddings! ✨
Press Ctrl+C to stop the server.
    `);
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n\n👋 Server shutting down gracefully...');
    console.log('💾 Saving data... (would save to database in production)');
    console.log('✅ Goodbye!\n');
    process.exit(0);
});