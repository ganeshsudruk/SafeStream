import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/Sidebar';
import { videosAPI } from '../services/api';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';
import {
  ArrowLeft, CheckCircle, AlertTriangle, Clock, RefreshCw,
  Play, Pause, Volume2, VolumeX, Maximize, RotateCcw, Trash2, Edit3, Tag
} from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';
import toast from 'react-hot-toast';

const VideoPlayer = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin, isEditor, user } = useAuth();
  const { processingEvents } = useSocket();

  const [video, setVideo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ title: '', description: '', category: '', tags: '' });
  const [saving, setSaving] = useState(false);
  const [muted, setMuted] = useState(false);
  const videoRef = useRef(null);

  const liveEvent = processingEvents[id];

  useEffect(() => {
    const fetchVideo = async () => {
      try {
        const { data } = await videosAPI.get(id);
        setVideo(data.video);
        setEditForm({
          title: data.video.title,
          description: data.video.description || '',
          category: data.video.category || 'Uncategorised',
          tags: data.video.tags?.join(', ') || '',
        });
      } catch (err) {
        setError(err.response?.data?.message || 'Video not found');
      } finally {
        setLoading(false);
      }
    };
    fetchVideo();
  }, [id]);

  // Refresh video data when processing completes
  useEffect(() => {
    if (liveEvent?.status === 'completed' && video?.status !== 'completed') {
      videosAPI.get(id).then(({ data }) => setVideo(data.video)).catch(() => {});
    }
  }, [liveEvent?.status]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await videosAPI.update(id, { ...editForm, tags: editForm.tags.split(',').map(t => t.trim()).filter(Boolean) });
      const { data } = await videosAPI.get(id);
      setVideo(data.video);
      setEditing(false);
      toast.success('Video updated!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this video permanently?')) return;
    try {
      await videosAPI.delete(id);
      toast.success('Video deleted');
      navigate('/library');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    }
  };

  const handleReprocess = async () => {
    try {
      await videosAPI.reprocess(id);
      toast.success('Reprocessing started');
    } catch (err) {
      toast.error('Failed to reprocess');
    }
  };

  const canEdit = isAdmin || (isEditor && video?.uploadedBy?._id === user?.id);
  const streamUrl = videosAPI.streamUrl(id);

  const getClassBadge = () => {
    const cls = liveEvent?.classification || video?.sensitivityResult?.classification;
    if (cls === 'safe') return <span className="badge badge-safe"><CheckCircle size={13} /> Safe Content</span>;
    if (cls === 'flagged') return <span className="badge badge-flagged"><AlertTriangle size={13} /> Flagged Content</span>;
    const s = liveEvent?.status || video?.status;
    if (s === 'processing' || s === 'queued') return <span className="badge badge-processing pulse"><Clock size={13} /> Processing…</span>;
    return <span className="badge badge-pending">Pending Analysis</span>;
  };

  if (loading) return <AppLayout><div style={{ display: 'flex', justifyContent: 'center', padding: 100 }}><div className="spinner" /></div></AppLayout>;
  if (error) return <AppLayout><div className="page"><div className="alert alert-error" style={{ maxWidth: 480, margin: '60px auto' }}>{error}</div></div></AppLayout>;

  const isProcessing = (liveEvent?.status === 'processing') || (video?.status === 'queued' || video?.status === 'processing');
  const isComplete = video?.status === 'completed';

  return (
    <AppLayout>
      <div className="page fade-in">
        <button className="btn btn-ghost btn-sm" style={{ marginBottom: 20 }} onClick={() => navigate('/library')}>
          <ArrowLeft size={16} /> Back to Library
        </button>

        <div className="player-layout">
          {/* Left — Player */}
          <div>
            {/* Video player */}
            <div className="player-wrap">
              {isComplete ? (
                <video
                  ref={videoRef}
                  className="video-player"
                  controls
                  muted={muted}
                  preload="metadata"
                  src={streamUrl}
                  onError={() => toast.error('Playback error — check the file exists on the server')}
                >
                  Your browser does not support video playback.
                </video>
              ) : (
                <div className="player-placeholder">
                  {isProcessing ? (
                    <>
                      <RefreshCw size={48} style={{ color: 'var(--accent-primary)', animation: 'spin 1s linear infinite' }} />
                      <p style={{ marginTop: 16, color: 'var(--text-secondary)' }}>
                        {liveEvent?.message || 'Processing video…'}
                      </p>
                      {liveEvent?.progress > 0 && (
                        <div style={{ width: '70%', marginTop: 16 }}>
                          <div className="progress-bar">
                            <div className="progress-fill" style={{ width: `${liveEvent.progress}%` }} />
                          </div>
                          <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>{liveEvent.progress}%</div>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <Play size={48} style={{ color: 'var(--text-muted)' }} />
                      <p style={{ marginTop: 12, color: 'var(--text-muted)' }}>Video not ready</p>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Sensitivity result */}
            {video?.sensitivityResult?.classification && video.sensitivityResult.classification !== 'pending' && (
              <div className={`alert ${video.sensitivityResult.classification === 'flagged' ? 'alert-error' : 'alert-success'}`} style={{ marginTop: 16 }}>
                <div>
                  <strong>{video.sensitivityResult.classification === 'flagged' ? '⚠ Flagged Content' : '✓ Safe Content'}</strong>
                  {video.sensitivityResult.score !== null && (
                    <div style={{ fontSize: 12, marginTop: 4 }}>
                      Sensitivity score: {(video.sensitivityResult.score * 100).toFixed(1)}%
                    </div>
                  )}
                  {video.sensitivityResult.reasons?.map((r, i) => (
                    <div key={i} style={{ fontSize: 12, marginTop: 4 }}>• {r}</div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right — Metadata */}
          <div>
            <div className="card" style={{ marginBottom: 16 }}>
              {editing ? (
                <form onSubmit={handleSave}>
                  <div className="form-group">
                    <label className="form-label">Title</label>
                    <input className="form-input" value={editForm.title} onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Description</label>
                    <textarea className="form-input" rows={3} style={{ resize: 'vertical' }} value={editForm.description} onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Category</label>
                    <select className="form-input" value={editForm.category} onChange={(e) => setEditForm((p) => ({ ...p, category: e.target.value }))}>
                      {['Uncategorised','Education','Entertainment','Marketing','Training','News','Sports','Technology','Other'].map(c => <option key={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Tags</label>
                    <input className="form-input" placeholder="tag1, tag2" value={editForm.tags} onChange={(e) => setEditForm((p) => ({ ...p, tags: e.target.value }))} />
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(false)}>Cancel</button>
                  </div>
                </form>
              ) : (
                <>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
                    <h2 style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.3 }}>{video.title}</h2>
                    {canEdit && <button className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}><Edit3 size={14} /></button>}
                  </div>

                  <div style={{ marginBottom: 16 }}>{getClassBadge()}</div>

                  {video.description && <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 16, lineHeight: 1.6 }}>{video.description}</p>}

                  <div className="meta-grid">
                    {[
                      { label: 'Uploaded', value: formatDistanceToNow(new Date(video.createdAt), { addSuffix: true }) },
                      { label: 'File Size', value: `${(video.fileSize / (1024 * 1024)).toFixed(1)} MB` },
                      { label: 'Format', value: video.mimeType.split('/')[1]?.toUpperCase() },
                      { label: 'Status', value: video.status },
                      { label: 'Category', value: video.category },
                      { label: 'Views', value: video.viewCount || 0 },
                      { label: 'Uploader', value: video.uploadedBy?.name || '—' },
                    ].map(({ label, value }) => (
                      <div key={label} className="meta-item">
                        <div className="meta-label">{label}</div>
                        <div className="meta-value">{value}</div>
                      </div>
                    ))}
                  </div>

                  {video.tags?.length > 0 && (
                    <div style={{ marginTop: 16, display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <Tag size={13} style={{ color: 'var(--text-muted)' }} />
                      {video.tags.map((t) => (
                        <span key={t} style={{ fontSize: 12, padding: '3px 10px', background: 'var(--bg-elevated)', borderRadius: 100, color: 'var(--text-secondary)' }}>#{t}</span>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Actions */}
            {canEdit && !editing && (
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Actions</h3>
                {video.status === 'failed' && (
                  <button className="btn btn-secondary btn-full btn-sm" onClick={handleReprocess}><RotateCcw size={14} /> Reprocess Video</button>
                )}
                <button className="btn btn-danger btn-full btn-sm" onClick={handleDelete}><Trash2 size={14} /> Delete Video</button>
              </div>
            )}
          </div>
        </div>
      </div>

      <style>{`
        .player-layout { display: grid; grid-template-columns: 1fr 380px; gap: 24px; align-items: start; }
        @media(max-width: 1024px) { .player-layout { grid-template-columns: 1fr; } }
        .player-wrap { background: #000; border-radius: var(--radius-lg); overflow: hidden; aspect-ratio: 16/9; position: relative; }
        .video-player { width: 100%; height: 100%; display: block; }
        .player-placeholder { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: var(--bg-elevated); }
        .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .meta-item { }
        .meta-label { font-size: 11px; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px; }
        .meta-value { font-size: 14px; font-weight: 500; color: var(--text-primary); }
        .page-header { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 32px; gap: 16px; }
        .page-title { font-size: 28px; font-weight: 800; letter-spacing: -0.02em; margin-bottom: 4px; }
      `}</style>
    </AppLayout>
  );
};

export default VideoPlayer;
