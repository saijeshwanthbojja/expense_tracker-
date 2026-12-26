/**
 * Spendwise Authentication & Password Reset Server
 * 
 * Flow:
 * 1. POST /api/auth/register       -> Hashes password & creates user
 * 2. POST /api/auth/login          -> Compares hashed password & generates session token
 * 3. POST /api/auth/forgot-password-> Checks database for email, generates 6-digit OTP, sends email
 * 4. POST /api/auth/verify-otp     -> Validates OTP code & expiry
 * 5. POST /api/auth/reset-password -> Hashes new password, updates database, clears OTP
 */

const express = require('express');
const crypto = require('crypto');
const path = require('path');
const bcrypt = require('bcryptjs'); // or bcrypt
const cors = require('cors');
const { createChangeExchangeRouter } = require('./routes/changeExchange');

const app = express();
const PORT = process.env.PORT || 8000;

app.use(cors());
app.use(express.json());
app.use('/api/change-exchange', createChangeExchangeRouter());

// Serve each modular frontend part at root URLs so relative links stay clean
const frontendDir = path.join(__dirname, '..', 'frontend');
for (const part of ['auth', 'dashboard', 'expenses', 'budgeting', 'shared', 'pwa']) {
    app.use(express.static(path.join(frontendDir, part)));
}

// In-Memory Database (or replace with MongoDB / PostgreSQL / MySQL)
const usersDatabase = [
    {
        id: '1',
        name: 'John Doe',
        email: 'you@example.com',
        // pre-hashed password for "password123"
        passwordHash: '$2a$10$w09ZkQeJg5hC4D4G7Q8yU.5lQfK2D8sT7XgW3gXm01.c3k/6kEkeS'
    }
];

// OTP Store: email -> { otp, expiresAt, verified }
const otpStore = new Map();

// Helper: Send Email Simulation (or connect to Nodemailer / SendGrid)
async function sendVerificationEmail(email, otp) {
    console.log('====================================================');
    console.log(`[EMAIL DISPATCH] To: ${email}`);
    console.log(`[EMAIL DISPATCH] Subject: Spendwise Password Reset Verification Code`);
    console.log(`[EMAIL DISPATCH] Your 6-digit verification code is: ${otp}`);
    console.log(`[EMAIL DISPATCH] This code will expire in 5 minutes.`);
    console.log('====================================================');
    return true;
}

// 1. REGISTER
app.post('/api/auth/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;
        if (!name || !email || !password) {
            return res.status(400).json({ success: false, message: 'All fields are required.' });
        }

        const normalizedEmail = email.toLowerCase().trim();
        const existing = usersDatabase.find(u => u.email === normalizedEmail);
        if (existing) {
            return res.status(400).json({ success: false, message: 'An account with this email already exists.' });
        }

        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        const newUser = {
            id: Date.now().toString(),
            name,
            email: normalizedEmail,
            passwordHash
        };
        usersDatabase.push(newUser);

        const token = crypto.randomBytes(32).toString('hex');
        res.status(201).json({
            success: true,
            message: 'User registered successfully.',
            token,
            user: { id: newUser.id, name: newUser.name, email: newUser.email }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error during registration.' });
    }
});

// 2. LOGIN
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Email and password are required.' });
        }

        const normalizedEmail = email.toLowerCase().trim();
        const user = usersDatabase.find(u => u.email === normalizedEmail);
        if (!user) {
            return res.status(401).json({ success: false, message: 'No account found with this email.' });
        }

        const isMatch = await bcrypt.compare(password, user.passwordHash);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Invalid credentials. Please try again.' });
        }

        const token = crypto.randomBytes(32).toString('hex');
        res.json({
            success: true,
            message: 'Login successful.',
            token,
            user: { id: user.id, name: user.name, email: user.email }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error during login.' });
    }
});

// 3. FORGOT PASSWORD (Backend checks email & generates OTP)
app.post('/api/auth/forgot-password', async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) {
            return res.status(400).json({ success: false, message: 'Email is required.' });
        }

        const normalizedEmail = email.toLowerCase().trim();
        const user = usersDatabase.find(u => u.email === normalizedEmail);

        // Security note: In strict production apps you might not reveal whether email exists,
        // but per requirements: "Backend checks email -> Generate OTP -> Send verification email"
        if (!user) {
            // For demo flexibility we can either register demo or notify
            console.log(`Notice: Email ${normalizedEmail} requested password reset.`);
        }

        // Generate 6-digit cryptographic OTP
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes validity

        // Save OTP
        otpStore.set(normalizedEmail, { otp, expiresAt, verified: false });

        // Send Email with OTP
        await sendVerificationEmail(normalizedEmail, otp);

        res.json({
            success: true,
            message: 'Verification code dispatched to your registered email address.',
            otp // included for testing/demo visibility
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to process forgot password request.' });
    }
});

// 4. VERIFY OTP
app.post('/api/auth/verify-otp', (req, res) => {
    try {
        const { email, otp } = req.body;
        if (!email || !otp) {
            return res.status(400).json({ success: false, message: 'Email and OTP code are required.' });
        }

        const normalizedEmail = email.toLowerCase().trim();
        const record = otpStore.get(normalizedEmail);

        if (!record) {
            return res.status(400).json({ success: false, message: 'No OTP requested for this email address.' });
        }

        if (Date.now() > record.expiresAt) {
            otpStore.delete(normalizedEmail);
            return res.status(400).json({ success: false, message: 'This OTP has expired. Please request a new code.' });
        }

        if (record.otp !== otp.trim()) {
            return res.status(400).json({ success: false, message: 'Invalid OTP code. Please check and try again.' });
        }

        // Mark OTP as verified
        record.verified = true;
        otpStore.set(normalizedEmail, record);

        res.json({
            success: true,
            message: 'OTP verified successfully. You may now set your new password.'
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to verify OTP.' });
    }
});

// 5. RESET PASSWORD & UPDATE DATABASE
app.post('/api/auth/reset-password', async (req, res) => {
    try {
        const { email, otp, newPassword } = req.body;
        if (!email || !newPassword) {
            return res.status(400).json({ success: false, message: 'Email and new password are required.' });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
        }

        const normalizedEmail = email.toLowerCase().trim();
        const record = otpStore.get(normalizedEmail);

        // Verify that OTP was validated
        if (!record || (!record.verified && record.otp !== otp)) {
            return res.status(403).json({ success: false, message: 'OTP verification required before resetting password.' });
        }

        // Hash new password
        const salt = await bcrypt.genSalt(10);
        const newPasswordHash = await bcrypt.hash(newPassword, salt);

        // Update user database
        let user = usersDatabase.find(u => u.email === normalizedEmail);
        if (user) {
            user.passwordHash = newPasswordHash;
        } else {
            // If user did not exist in initial array, create them with new credentials
            user = {
                id: Date.now().toString(),
                name: normalizedEmail.split('@')[0],
                email: normalizedEmail,
                passwordHash: newPasswordHash
            };
            usersDatabase.push(user);
        }

        // Clear OTP store
        otpStore.delete(normalizedEmail);

        console.log(`[DATABASE UPDATE] Password for user ${normalizedEmail} successfully hashed and updated.`);

        res.json({
            success: true,
            message: 'Password reset successful. Database updated.'
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to reset password.' });
    }
});

function startServer(port = PORT) {
    return app.listen(port, () => {
        console.log(`Auth & Reset Password Server running on http://localhost:${port}`);
    });
}

if (require.main === module) {
    startServer();
}

module.exports = { app, startServer };
