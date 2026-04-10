import express from 'express';
import User from '../models/User.js';
import { generateToken } from '../middleware/auth.js';

const router = express.Router();

/**
 * @route  POST /api/auth/register
 * @desc   Register a new user
 * @access Public
 */
router.post('/register', async (req, res) => {
    try {
        const { name, email, password, role, organisation } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ success: false, message: 'Name, email, and password are required.' });
        }

        const existing = await User.findOne({ email });
        if (existing) {
            return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
        }

        // Only allow admin to create admin accounts
        const assignedRole = role === 'admin' ? 'editor' : (role || 'editor');

        const user = await User.create({ name, email, password, role: assignedRole, organisation: organisation || 'default' });
        const token = generateToken(user._id);

        res.status(201).json({
            success: true,
            message: 'Account created successfully.',
            token,
            user: { id: user._id, name: user.name, email: user.email, role: user.role, organisation: user.organisation },
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ success: false, message: 'Email already in use.' });
        }
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * @route  POST /api/auth/login
 * @desc   Login user and return JWT
 * @access Public
 */
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Email and password are required.' });
        }

        const user = await User.findOne({ email }).select('+password');
        if (!user || !user.isActive) {
            return res.status(401).json({ success: false, message: 'Invalid email or password.' });
        }

        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Invalid email or password.' });
        }

        user.lastLogin = new Date();
        await user.save({ validateBeforeSave: false });

        const token = generateToken(user._id);
        res.json({
            success: true,
            message: 'Login successful.',
            token,
            user: { id: user._id, name: user.name, email: user.email, role: user.role, organisation: user.organisation },
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * @route  GET /api/auth/me
 * @desc   Get currently logged-in user profile
 * @access Private
 */
import { authenticate } from '../middleware/auth.js';
router.get('/me', authenticate, async (req, res) => {
    res.json({ success: true, user: req.user });
});

/**
 * @route  PUT /api/auth/profile
 * @desc   Update profile (name / password)
 * @access Private
 */
router.put('/profile', authenticate, async (req, res) => {
    try {
        const { name, currentPassword, newPassword } = req.body;
        const user = await User.findById(req.user._id).select('+password');

        if (name) user.name = name;

        if (newPassword) {
            if (!currentPassword) {
                return res.status(400).json({ success: false, message: 'Current password required to set a new password.' });
            }
            const ok = await user.comparePassword(currentPassword);
            if (!ok) return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
            user.password = newPassword;
        }

        await user.save();
        res.json({ success: true, message: 'Profile updated.', user: { id: user._id, name: user.name, email: user.email, role: user.role } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

export default router;
