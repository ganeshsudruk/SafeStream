import mongoose from 'mongoose';

/**
 * Video Schema
 * Stores metadata, processing status, sensitivity analysis results,
 * and ownership for multi-tenant user isolation.
 */
const videoSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Video title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
      default: '',
    },
    filename: {
      type: String,
      required: true,
    },
    originalName: {
      type: String,
      required: true,
    },
    filePath: {
      type: String,
      required: true,
    },
    fileSize: {
      type: Number,
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    duration: {
      type: Number, // in seconds
      default: null,
    },
    resolution: {
      width: { type: Number, default: null },
      height: { type: Number, default: null },
    },
    tags: [
      {
        type: String,
        trim: true,
      },
    ],
    category: {
      type: String,
      trim: true,
      default: 'Uncategorised',
    },
    // Processing pipeline status
    status: {
      type: String,
      enum: {
        values: ['uploading', 'queued', 'processing', 'completed', 'failed'],
        message: 'Invalid status',
      },
      default: 'queued',
    },
    processingProgress: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    // Sensitivity analysis results
    sensitivityResult: {
      classification: {
        type: String,
        enum: ['safe', 'flagged', 'pending', 'error'],
        default: 'pending',
      },
      score: {
        type: Number,
        min: 0,
        max: 1,
        default: null,
      },
      reasons: [
        {
          type: String,
        },
      ],
      analysedAt: {
        type: Date,
        default: null,
      },
    },
    // Multi-tenant ownership
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    organisation: {
      type: String,
      required: true,
      default: 'default',
    },
    // Viewer access control (for viewer-role users)
    allowedViewers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    isPublic: {
      type: Boolean,
      default: false,
    },
    viewCount: {
      type: Number,
      default: 0,
    },
    processingError: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Index for fast queries
videoSchema.index({ uploadedBy: 1, status: 1 });
videoSchema.index({ organisation: 1 });
videoSchema.index({ 'sensitivityResult.classification': 1 });
videoSchema.index({ createdAt: -1 });

// Virtual for formatted file size
videoSchema.virtual('fileSizeFormatted').get(function () {
  const bytes = this.fileSize;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
});

videoSchema.set('toJSON', { virtuals: true });

const Video = mongoose.model('Video', videoSchema);
export default Video;
