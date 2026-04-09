import Video from '../models/Video.js';

/**
 * Sensitivity Analysis Service
 *
 * Simulates a real-world video content screening pipeline.
 * In production, replace each stage with a real ML/CV API call
 * (e.g., Google Video Intelligence, AWS Rekognition, Azure Video Indexer).
 *
 * Pipeline stages:
 *  1. Frame extraction (simulated)
 *  2. Audio transcription (simulated)
 *  3. Object/scene detection (simulated)
 *  4. Final classification: safe | flagged
 */

// Keyword patterns that would indicate sensitive content
const SENSITIVE_KEYWORDS = [
  'violence', 'explicit', 'adult', 'gore', 'nsfw',
  'weapon', 'drug', 'abuse', 'hate', 'terror',
];

const FLAGGED_EXTENSIONS = []; // Reserved for future use

/**
 * Checks the filename for obviously sensitive naming patterns
 */
const checkFilename = (filename) => {
  const lower = filename.toLowerCase();
  return SENSITIVE_KEYWORDS.some((kw) => lower.includes(kw));
};

/**
 * Simulated ML analysis — produces a deterministic-ish score
 * based on filename hash so results are consistent per video.
 */
const simulateMLScore = (filename) => {
  let hash = 0;
  for (let i = 0; i < filename.length; i++) {
    hash = (hash << 5) - hash + filename.charCodeAt(i);
    hash |= 0;
  }
  // Normalise to 0–1 range
  return Math.abs(hash % 100) / 100;
};

/**
 * Emit real-time progress updates via Socket.io
 */
const emitProgress = (io, videoId, userId, stage, progress, message) => {
  if (!io) return;
  io.to(`user_${userId}`).emit('processing_progress', {
    videoId,
    stage,
    progress,
    message,
    timestamp: new Date().toISOString(),
  });
};

/**
 * Sleep helper for simulating processing time
 */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Main analysis function — processes a video through the full pipeline
 * @param {string} videoId - MongoDB video ID
 * @param {string} userId  - User who owns the video
 * @param {Object} io      - Socket.io server instance
 */
export const analyseVideo = async (videoId, userId, io) => {
  const BASE_DELAY = parseInt(process.env.PROCESSING_SIMULATION_MS) || 3000;

  try {
    // ── Stage 1: Validation ─────────────────────────────────────────
    emitProgress(io, videoId, userId, 'validation', 5, 'Validating file format...');
    await Video.findByIdAndUpdate(videoId, {
      status: 'processing',
      processingProgress: 5,
    });
    await sleep(BASE_DELAY * 0.15);

    // ── Stage 2: Frame Extraction ───────────────────────────────────
    emitProgress(io, videoId, userId, 'extraction', 20, 'Extracting video frames...');
    await Video.findByIdAndUpdate(videoId, { processingProgress: 20 });
    await sleep(BASE_DELAY * 0.25);

    // ── Stage 3: Audio Analysis ─────────────────────────────────────
    emitProgress(io, videoId, userId, 'audio', 45, 'Analysing audio track...');
    await Video.findByIdAndUpdate(videoId, { processingProgress: 45 });
    await sleep(BASE_DELAY * 0.2);

    // ── Stage 4: Scene / Object Detection ──────────────────────────
    emitProgress(io, videoId, userId, 'detection', 65, 'Running scene & object detection...');
    await Video.findByIdAndUpdate(videoId, { processingProgress: 65 });
    await sleep(BASE_DELAY * 0.2);

    // ── Stage 5: Sensitivity Classification ────────────────────────
    emitProgress(io, videoId, userId, 'classification', 85, 'Classifying content sensitivity...');
    await Video.findByIdAndUpdate(videoId, { processingProgress: 85 });
    await sleep(BASE_DELAY * 0.15);

    // Retrieve video for analysis
    const video = await Video.findById(videoId);
    if (!video) throw new Error('Video not found during analysis');

    const hasKeyword = checkFilename(video.originalName);
    const mlScore = simulateMLScore(video.filename);

    // Determine classification
    const isFlagged = hasKeyword || mlScore > 0.75;
    const classification = isFlagged ? 'flagged' : 'safe';
    const reasons = [];

    if (hasKeyword) reasons.push('Filename contains potentially sensitive keywords');
    if (mlScore > 0.75) reasons.push(`Content analysis score: ${(mlScore * 100).toFixed(1)}% sensitivity detected`);
    if (!isFlagged) reasons.push('No sensitive content patterns detected');

    // ── Stage 6: Finalise ───────────────────────────────────────────
    emitProgress(io, videoId, userId, 'finalising', 95, 'Finalising results...');
    await sleep(BASE_DELAY * 0.05);

    await Video.findByIdAndUpdate(videoId, {
      status: 'completed',
      processingProgress: 100,
      'sensitivityResult.classification': classification,
      'sensitivityResult.score': mlScore,
      'sensitivityResult.reasons': reasons,
      'sensitivityResult.analysedAt': new Date(),
      processingError: null,
    });

    // Emit final result
    emitProgress(io, videoId, userId, 'completed', 100,
      `Analysis complete: ${classification.toUpperCase()}`
    );

    // Emit dedicated completion event with full result
    if (io) {
      io.to(`user_${userId}`).emit('processing_complete', {
        videoId,
        classification,
        score: mlScore,
        reasons,
        timestamp: new Date().toISOString(),
      });
    }

    console.log(`✅ Analysis complete for video ${videoId}: ${classification}`);
    return { classification, score: mlScore, reasons };

  } catch (error) {
    console.error(`❌ Analysis failed for video ${videoId}:`, error.message);

    await Video.findByIdAndUpdate(videoId, {
      status: 'failed',
      processingError: error.message,
      'sensitivityResult.classification': 'error',
    });

    if (io) {
      io.to(`user_${userId}`).emit('processing_error', {
        videoId,
        error: error.message,
        timestamp: new Date().toISOString(),
      });
    }

    throw error;
  }
};
