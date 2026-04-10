import express from 'express';
import fs from 'fs';
import path from 'path';
import Video from '../models/Video.js';
import { authenticate, authorise } from '../middleware/auth.js';
import { upload, handleUploadError } from '../middleware/upload.js';
import { analyseVideo } from '../services/sensitivityAnalyzer.js';

const router = express.Router();
router.use(authenticate);

// We'll attach io inside server.js via router.io
let ioInstance = null;
export const setSocketIO = (io) => { ioInstance = io; };

/**
 * @route  POST /api/videos/upload
 * @desc   Upload a video file
 * @access Editor, Admin
 */
router.post(
    '/upload',
    authorise('editor', 'admin'),
    upload.single('video'),
    handleUploadError,
    async (req, res) => {
        try {
            if (!req.file) {
                return res.status(400).json({ success: false, message: 'No video file provided.' });
            }

            const { title, description, tags, category } = req.body;
            const tagsArr = tags ? tags.split(',').map((t) => t.trim()).filter(Boolean) : [];

            const video = await Video.create({
                title: title || req.file.originalname,
                description: description || '',
                filename: req.file.filename,
                originalName: req.file.originalname,
                filePath: req.file.path,
                fileSize: req.file.size,
                mimeType: req.file.mimetype,
                tags: tagsArr,
                category: category || 'Uncategorised',
                uploadedBy: req.user._id,
                organisation: req.user.organisation,
                status: 'queued',
            });

            // Respond immediately, then start processing in background
            res.status(201).json({
                success: true,
                message: 'Video uploaded successfully. Processing started.',
                video,
            });

            // Kick off sensitivity analysis asynchronously
            analyseVideo(video._id.toString(), req.user._id.toString(), ioInstance).catch((err) =>
                console.error('Background analysis error:', err.message)
            );
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }
);

/**
 * @route  GET /api/videos
 * @desc   List videos (own videos for editor/viewer; all for admin)
 * @access All authenticated
 */
router.get('/', async (req, res) => {
    try {
        const { status, classification, category, search, page = 1, limit = 12, sort = '-createdAt' } = req.query;

        const filter = {};

        // Multi-tenant isolation: non-admins see only their own org's videos
        if (req.user.role === 'admin') {
            // Admin sees all videos, optionally filtered by org
        } else if (req.user.role === 'viewer') {
            filter.$or = [
                { uploadedBy: req.user._id },
                { allowedViewers: req.user._id },
                { isPublic: true },
            ];
        } else {
            // Editor sees only their own videos
            filter.uploadedBy = req.user._id;
        }

        if (status) filter.status = status;
        if (classification) filter['sensitivityResult.classification'] = classification;
        if (category) filter.category = category;
        if (search) {
            filter.$or = [
                { title: { $regex: search, $options: 'i' } },
                { description: { $regex: search, $options: 'i' } },
                { tags: { $regex: search, $options: 'i' } },
            ];
        }

        const skip = (parseInt(page) - 1) * parseInt(limit);
        const [videos, total] = await Promise.all([
            Video.find(filter)
                .populate('uploadedBy', 'name email')
                .sort(sort)
                .skip(skip)
                .limit(parseInt(limit)),
            Video.countDocuments(filter),
        ]);

        res.json({
            success: true,
            videos,
            total,
            page: parseInt(page),
            pages: Math.ceil(total / parseInt(limit)),
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * @route  GET /api/videos/:id
 * @desc   Get a single video's metadata
 * @access Authenticated (with ownership check)
 */
router.get('/:id', async (req, res) => {
    try {
        const video = await Video.findById(req.params.id).populate('uploadedBy', 'name email');
        if (!video) return res.status(404).json({ success: false, message: 'Video not found.' });

        // Access check
        const isOwner = video.uploadedBy._id.toString() === req.user._id.toString();
        const isAdmin = req.user.role === 'admin';
        const isAllowedViewer = video.allowedViewers.includes(req.user._id);

        if (!isOwner && !isAdmin && !isAllowedViewer && !video.isPublic) {
            return res.status(403).json({ success: false, message: 'Access denied.' });
        }

        res.json({ success: true, video });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * @route  GET /api/videos/:id/stream
 * @desc   Stream video using HTTP Range Requests
 * @access Authenticated (with ownership check)
 */
router.get('/:id/stream', async (req, res) => {
    try {
        const video = await Video.findById(req.params.id);
        if (!video) return res.status(404).json({ success: false, message: 'Video not found.' });

        // Only stream completed videos
        if (video.status !== 'completed') {
            return res.status(400).json({ success: false, message: 'Video is not ready for streaming yet.' });
        }

        // Access check
        const isOwner = video.uploadedBy.toString() === req.user._id.toString();
        const isAdmin = req.user.role === 'admin';
        const isAllowedViewer = video.allowedViewers.map(String).includes(req.user._id.toString());

        if (!isOwner && !isAdmin && !isAllowedViewer && !video.isPublic) {
            return res.status(403).json({ success: false, message: 'Access denied.' });
        }

        const filePath = path.resolve(video.filePath);
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ success: false, message: 'Video file not found on disk.' });
        }

        const stat = fs.statSync(filePath);
        const fileSize = stat.size;
        const rangeHeader = req.headers.range;

        if (rangeHeader) {
            // Partial content — HTTP 206
            const parts = rangeHeader.replace(/bytes=/, '').split('-');
            const start = parseInt(parts[0], 10);
            const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
            const chunkSize = end - start + 1;
            const chunk = fs.createReadStream(filePath, { start, end });

            res.writeHead(206, {
                'Content-Range': `bytes ${start}-${end}/${fileSize}`,
                'Accept-Ranges': 'bytes',
                'Content-Length': chunkSize,
                'Content-Type': video.mimeType,
                'Cache-Control': 'no-cache',
            });
            chunk.pipe(res);
        } else {
            // Full file
            res.writeHead(200, {
                'Content-Length': fileSize,
                'Content-Type': video.mimeType,
                'Accept-Ranges': 'bytes',
            });
            fs.createReadStream(filePath).pipe(res);
        }

        // Increment view count (fire and forget)
        Video.findByIdAndUpdate(req.params.id, { $inc: { viewCount: 1 } }).catch(() => { });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * @route  PUT /api/videos/:id
 * @desc   Update video metadata (title, description, tags, category)
 * @access Owner (editor/admin)
 */
router.put('/:id', authorise('editor', 'admin'), async (req, res) => {
    try {
        const video = await Video.findById(req.params.id);
        if (!video) return res.status(404).json({ success: false, message: 'Video not found.' });

        const isOwner = video.uploadedBy.toString() === req.user._id.toString();
        if (!isOwner && req.user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Access denied.' });
        }

        const { title, description, tags, category, isPublic, allowedViewers } = req.body;
        if (title) video.title = title;
        if (description !== undefined) video.description = description;
        if (tags) video.tags = tags;
        if (category) video.category = category;
        if (typeof isPublic === 'boolean') video.isPublic = isPublic;
        if (allowedViewers) video.allowedViewers = allowedViewers;

        await video.save();
        res.json({ success: true, message: 'Video updated.', video });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * @route  DELETE /api/videos/:id
 * @desc   Delete video (and file from disk)
 * @access Owner (editor/admin)
 */
router.delete('/:id', authorise('editor', 'admin'), async (req, res) => {
    try {
        const video = await Video.findById(req.params.id);
        if (!video) return res.status(404).json({ success: false, message: 'Video not found.' });

        const isOwner = video.uploadedBy.toString() === req.user._id.toString();
        if (!isOwner && req.user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Access denied.' });
        }

        // Delete file from disk
        const filePath = path.resolve(video.filePath);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        await video.deleteOne();
        res.json({ success: true, message: 'Video deleted successfully.' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * @route  POST /api/videos/:id/reprocess
 * @desc   Re-trigger sensitivity analysis
 * @access Editor, Admin
 */
router.post('/:id/reprocess', authorise('editor', 'admin'), async (req, res) => {
    try {
        const video = await Video.findById(req.params.id);
        if (!video) return res.status(404).json({ success: false, message: 'Video not found.' });

        const isOwner = video.uploadedBy.toString() === req.user._id.toString();
        if (!isOwner && req.user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Access denied.' });
        }

        await Video.findByIdAndUpdate(req.params.id, {
            status: 'queued',
            processingProgress: 0,
            'sensitivityResult.classification': 'pending',
            'sensitivityResult.score': null,
            'sensitivityResult.reasons': [],
            processingError: null,
        });

        res.json({ success: true, message: 'Reprocessing started.' });

        analyseVideo(video._id.toString(), req.user._id.toString(), ioInstance).catch((err) =>
            console.error('Reprocess error:', err.message)
        );
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

export default router;
