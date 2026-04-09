import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/Sidebar';
import { videosAPI } from '../services/api';
import { useSocket } from '../context/SocketContext';
import { Upload, Film, X, CheckCircle, AlertCircle, CloudUpload, Tag, FileVideo } from 'lucide-react';
import toast from 'react-hot-toast';

const ACCEPTED = ['video/mp4', 'video/webm', 'video/ogg', 'video/avi', 'video/quicktime', 'video/x-msvideo', 'video/x-matroska', 'video/mpeg'];
const MAX_MB = 500;

const UploadPage = () => {
  const navigate = useNavigate();
  const { processingEvents } = useSocket();

  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState(null);
  const [form, setForm] = useState({ title: '', description: '', tags: '', category: 'Uncategorised' });
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadedVideoId, setUploadedVideoId] = useState(null);
  const [error, setError] = useState('');
  const fileInputRef = useRef();

  const validateFile = (f) => {
    if (!ACCEPTED.includes(f.type)) return `Unsupported format. Allowed: MP4, WebM, AVI, MOV, MKV.`;
    if (f.size > MAX_MB * 1024 * 1024) return `File too large. Maximum size is ${MAX_MB} MB.`;
    return null;
  };

  const handleFile = useCallback((f) => {
    if (!f) return;
    const err = validateFile(f);
    if (err) { toast.error(err); return; }
    setFile(f);
    setError('');
    if (!form.title) setForm((p) => ({ ...p, title: f.name.replace(/\.[^/.]+$/, '') }));
  }, [form.title]);

  const onDrop = useCallback((e) => {
    e.preventDefault(); setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  }, [handleFile]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) { setError('Please select a video file.'); return; }
    if (!form.title.trim()) { setError('Please add a title.'); return; }

    setUploading(true);
    setUploadProgress(0);

    const fd = new FormData();
    fd.append('video', file);
    fd.append('title', form.title.trim());
    fd.append('description', form.description.trim());
    fd.append('tags', form.tags);
    fd.append('category', form.category);

    try {
      const { data } = await videosAPI.upload(fd, setUploadProgress);
      setUploadedVideoId(data.video._id);
      toast.success('Video uploaded! Processing started…');
    } catch (err) {
      setError(err.response?.data?.message || 'Upload failed.');
      setUploading(false);
    }
  };

  const processingEvent = uploadedVideoId ? processingEvents[uploadedVideoId] : null;

  // ── Post-upload view ─────────────────────────────────────────────────────────
  if (uploadedVideoId) {
    const isDone = processingEvent?.status === 'completed';
    const isFailed = processingEvent?.status === 'failed';
    const cls = processingEvent?.classification;

    return (
      <AppLayout>
        <div className="page fade-in">
          <div className="processing-card card-glass">
            <div className="processing-icon-wrap">
              {isDone ? (
                cls === 'flagged'
                  ? <AlertCircle size={48} style={{ color: 'var(--accent-danger)' }} />
                  : <CheckCircle size={48} style={{ color: 'var(--accent-success)' }} />
              ) : isFailed ? (
                <AlertCircle size={48} style={{ color: 'var(--accent-danger)' }} />
              ) : (
                <div className="spinner" style={{ width: 52, height: 52, borderTopColor: 'var(--accent-primary)' }} />
              )}
            </div>
            <h2>{isFailed ? 'Processing Failed' : isDone ? 'Analysis Complete' : 'Processing Video…'}</h2>
            <p>
              {isFailed ? processingEvent?.message : isDone
                ? `Your video has been classified as ${cls?.toUpperCase()}`
                : processingEvent?.message || 'Preparing analysis pipeline…'}
            </p>

            {!isDone && !isFailed && (
              <>
                <div className="progress-bar" style={{ marginTop: 24, marginBottom: 8 }}>
                  <div className="progress-fill" style={{ width: `${processingEvent?.progress || 0}%` }} />
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center' }}>
                  {processingEvent?.progress || 0}% — {processingEvent?.stage || 'queued'}
                </div>
              </>
            )}

            {isDone && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 24, width: '100%', maxWidth: 320 }}>
                <div className={`alert ${cls === 'flagged' ? 'alert-error' : 'alert-success'}`} style={{ textAlign: 'left' }}>
                  <div>
                    <strong>Classification: {cls?.toUpperCase()}</strong>
                    {processingEvent?.reasons?.map((r, i) => <div key={i} style={{ fontSize: 12, marginTop: 4 }}>• {r}</div>)}
                  </div>
                </div>
                <button className="btn btn-primary btn-full" onClick={() => navigate(`/library/${uploadedVideoId}`)}>
                  <Film size={16} /> Watch Video
                </button>
                <button className="btn btn-secondary btn-full" onClick={() => { setFile(null); setUploadedVideoId(null); setUploading(false); setForm({ title: '', description: '', tags: '', category: 'Uncategorised' }); }}>
                  <Upload size={16} /> Upload Another
                </button>
              </div>
            )}
          </div>
        </div>
        <style>{`
          .processing-card { max-width: 520px; margin: 60px auto; padding: 60px 40px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 16px; }
          .processing-icon-wrap { margin-bottom: 8px; }
          .processing-card h2 { font-size: 24px; font-weight: 800; }
          .processing-card p { color: var(--text-secondary); font-size: 15px; }
        `}</style>
      </AppLayout>
    );
  }

  // ── Upload form ──────────────────────────────────────────────────────────────
  return (
    <AppLayout>
      <div className="page fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Upload Video</h1>
            <p className="page-subtitle">Upload a video for sensitivity analysis and streaming</p>
          </div>
        </div>

        <div className="upload-layout">
          {/* Drop Zone */}
          <div>
            {!file ? (
              <div
                id="upload-dropzone"
                className={`drop-zone ${dragging ? 'active' : ''}`}
                onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                onClick={() => fileInputRef.current.click()}
              >
                <div className="drop-zone-icon"><CloudUpload size={56} style={{ color: 'var(--accent-primary)' }} /></div>
                <h3>Drop your video here</h3>
                <p>or click to browse files</p>
                <p style={{ marginTop: 12, fontSize: 12, color: 'var(--text-muted)' }}>MP4, WebM, AVI, MOV, MKV — up to {MAX_MB} MB</p>
                <input ref={fileInputRef} type="file" accept={ACCEPTED.join(',')} style={{ display: 'none' }} onChange={(e) => handleFile(e.target.files[0])} />
              </div>
            ) : (
              <div className="file-preview card">
                <div className="file-preview-icon"><FileVideo size={36} style={{ color: 'var(--accent-primary)' }} /></div>
                <div className="file-preview-info">
                  <div className="file-preview-name">{file.name}</div>
                  <div className="file-preview-size">{(file.size / (1024 * 1024)).toFixed(1)} MB · {file.type}</div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => { setFile(null); setForm((p) => ({ ...p, title: '' })); }}><X size={16} /></button>
              </div>
            )}

            {/* Upload progress */}
            {uploading && uploadProgress < 100 && (
              <div className="card" style={{ marginTop: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 14 }}>
                  <span>Uploading…</span>
                  <strong style={{ color: 'var(--accent-primary)' }}>{uploadProgress}%</strong>
                </div>
                <div className="progress-bar">
                  <div className="progress-fill" style={{ width: `${uploadProgress}%` }} />
                </div>
              </div>
            )}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit}>
            <div className="card">
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 20 }}>Video Details</h3>

              {error && <div className="alert alert-error"><AlertCircle size={16} />{error}</div>}

              <div className="form-group">
                <label className="form-label">Title *</label>
                <input id="upload-title" type="text" className="form-input" placeholder="Enter video title" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} />
              </div>

              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea id="upload-desc" className="form-input" placeholder="Describe your video…" rows={3} style={{ resize: 'vertical' }} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
              </div>

              <div className="form-group">
                <label className="form-label">Category</label>
                <select id="upload-category" className="form-input" value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}>
                  {['Uncategorised', 'Education', 'Entertainment', 'Marketing', 'Training', 'News', 'Sports', 'Technology', 'Other'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label"><Tag size={13} /> Tags (comma-separated)</label>
                <input id="upload-tags" type="text" className="form-input" placeholder="e.g. tutorial, react, 2024" value={form.tags} onChange={(e) => setForm((p) => ({ ...p, tags: e.target.value }))} />
              </div>

              <button id="upload-submit" type="submit" className="btn btn-primary btn-full btn-lg" disabled={uploading || !file}>
                {uploading ? <><div className="spinner spinner-sm" />Uploading…</> : <><Upload size={16} />Upload & Analyse</>}
              </button>
            </div>
          </form>
        </div>
      </div>

      <style>{`
        .page-header { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 32px; gap: 16px; flex-wrap: wrap; }
        .page-title { font-size: 28px; font-weight: 800; letter-spacing: -0.02em; margin-bottom: 4px; }
        .page-subtitle { color: var(--text-secondary); font-size: 15px; }
        .upload-layout { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; align-items: start; }
        @media(max-width: 768px) { .upload-layout { grid-template-columns: 1fr; } }
        .file-preview { display: flex; align-items: center; gap: 16px; }
        .file-preview-icon { flex-shrink: 0; }
        .file-preview-info { flex: 1; min-width: 0; }
        .file-preview-name { font-weight: 600; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .file-preview-size { font-size: 12px; color: var(--text-muted); margin-top: 3px; }
      `}</style>
    </AppLayout>
  );
};

export default UploadPage;
