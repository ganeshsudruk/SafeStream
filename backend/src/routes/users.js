import express from 'express';
import User from '../models/User.js';
import Video from '../models/Video.js';
import { authenticate, authorise } from '../middleware/auth.js';

const router = express.Router();
router.use(authenticate);

/**
 * @route  GET /api/users
 * @desc   List all users (admin only)
 * @access Admin
 */
router.get('/', authorise('admin'), async (req, res) => {
  try {
    const { page = 1, limit = 20, role, organisation } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (organisation) filter.organisation = organisation;

    const users = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    const total = await User.countDocuments(filter);
    res.json({ success: true, users, total, page: parseInt(page), pages: Math.ceil(total / limit) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * @route  GET /api/users/:id
 * @desc   Get a single user (admin only)
 * @access Admin
 */
router.get('/:id', authorise('admin'), async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * @route  PUT /api/users/:id
 * @desc   Update user role / status (admin only)
 * @access Admin
 */
router.put('/:id', authorise('admin'), async (req, res) => {
  try {
    const { role, isActive, organisation } = req.body;
    const updateData = {};
    if (role) updateData.role = role;
    if (typeof isActive === 'boolean') updateData.isActive = isActive;
    if (organisation) updateData.organisation = organisation;

    const user = await User.findByIdAndUpdate(req.params.id, updateData, { new: true, runValidators: true }).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    res.json({ success: true, message: 'User updated.', user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * @route  DELETE /api/users/:id
 * @desc   Deactivate a user (admin only — soft delete)
 * @access Admin
 */
router.delete('/:id', authorise('admin'), async (req, res) => {
  try {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'You cannot deactivate your own account.' });
    }
    const user = await User.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true }).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    res.json({ success: true, message: 'User deactivated.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * @route  GET /api/users/stats/overview
 * @desc   Get system statistics (admin only)
 * @access Admin
 */
router.get('/stats/overview', authorise('admin'), async (req, res) => {
  try {
    const [totalUsers, totalVideos, safeVideos, flaggedVideos, processingVideos] = await Promise.all([
      User.countDocuments({ isActive: true }),
      Video.countDocuments(),
      Video.countDocuments({ 'sensitivityResult.classification': 'safe' }),
      Video.countDocuments({ 'sensitivityResult.classification': 'flagged' }),
      Video.countDocuments({ status: { $in: ['queued', 'processing'] } }),
    ]);

    res.json({
      success: true,
      stats: { totalUsers, totalVideos, safeVideos, flaggedVideos, processingVideos },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
