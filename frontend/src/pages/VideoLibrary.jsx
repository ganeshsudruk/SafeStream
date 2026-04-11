import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/Sidebar';
import { videosAPI } from '../services/api';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';
import {
  Film, Search, Filter, Upload, RefreshCw,
  CheckCircle, AlertTriangle, Clock, Trash2, RotateCcw, Eye
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

const CLASSIFICATIONS = ['all', 'safe', 'flagged', 'pending'];
const STATUSES = ['all', 'completed', 'processing', 'queued', 'failed'];

const VideoLibrary = () => {
  const navigate = useNavigate();
  const { isAdmin, isEditor } = useAuth();
  const { processingEvents } = useSocket();

  const [videos, setVideos] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [classification, setClassification] = useState('all');
  const [status, setStatus] = useState('all');
  const [deleting, setDeleting] = useState(null);

  const fetchVideos = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 12, sort: '-createdAt' };
      if (search) params.search = search;
      if (classification !== 'all') params.classification = classification;
      if (status !== 'all') params.status = status;
      const { data } = await videosAPI.list(params);
      setVideos(data.videos || []);
      setTotal(data.total || 0);
      setPages(data.pages || 1);
    } catch {
      toast.error('Failed to load videos');
    } finally {
      setLoading(false);
    }
  }, [page, search, classification, status]);

  useEffect(() => { fetchVideos(); }, [fetchVideos]);

  // Refresh list when a processing job completes
  useEffect(() => {
    const completed = Object.values(processingEvents).some(e => e.status === 'completed');
    if (completed) fetchVideos();
  }, [processingEvents]);

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Delete this video? This cannot be undone.')) return;
    setDeleting(id);
    try {
      await videosAPI.delete(id);
      toast.success('Video deleted');
      fetchVideos();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    } finally {
      setDeleting(null);
    }
  };

  const handleReprocess = async (id, e) => {
    e.stopPropagation();
    try {
      await videosAPI.reprocess(id);
      toast.success('Reprocessing started');
      fetchVideos();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reprocess');
    }
  };

  const getStatusBadge = (v) => {
    const liveEvent = processingEvents[v._id];
    if (liveEvent?.status === 'processing') {
      return <span className="badge badge-processing pulse"><RefreshCw size={11} /> {liveEvent.progress}%</span>;
    }
    const cls = v.sensitivityResult?.classification;
    if (cls === 'safe') return <span className="badge badge-safe"><CheckCircle size={11} /> Safe</span>;
    if (cls === 'flagged') return <span className="badge badge-flagged"><AlertTriangle size={11} /> Flagged</span>;
    if (v.status === 'queued') return <span className="badge badge-pending"><Clock size={11} /> Queued</span>;
    if (v.status === 'processing') return <span className="badge badge-processing pulse"><RefreshCw size={11} /> Processing</span>;
    if (v.status === 'failed') return <span className="badge badge-flagged">Failed</span>;
    return <span className="badge badge-pending">Pending</span>;
  };

  return (
    <AppLayout>
      <div className="page fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Video Library</h1>
            <p className="page-subtitle">{total} video{total !== 1 ? 's' : ''} in your library</p>
          </div>
          {isEditor && (
            <button className="btn btn-primary" onClick={() => navigate('/upload')}>
              <Upload size={16} /> Upload Video
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="filters-bar card" style={{ marginBottom: 24 }}>
          <div className="search-wrap">
            <Search size={16} className="search-icon" />
            <input
              id="lib-search"
              type="text"
              className="form-input search-input"
              placeholder="Search videos…"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
          <div className="filter-chips">
            <div className="filter-group">
              <Filter size={14} style={{ color: 'var(--text-muted)' }} />
              {CLASSIFICATIONS.map((c) => (
                <button
                  key={c}
                  className={`chip ${classification === c ? 'active' : ''}`}
                  onClick={() => { setClassification(c); setPage(1); }}
                >
                  {c.charAt(0).toUpperCase() + c.slice(1)}
                </button>
              ))}
            </div>
            <div className="filter-group">
              {STATUSES.map((s) => (
                <button
                  key={s}
                  className={`chip ${status === s ? 'active' : ''}`}
                  onClick={() => { setStatus(s); setPage(1); }}
                >
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}><div className="spinner" /></div>
        ) : videos.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">Video</div>
            <h3>No videos found</h3>
            <p>Try adjusting your filters or upload a new video</p>
          </div>
        ) : (
          <div className="grid-3">
            {videos.map((v) => {
              const liveProgress = processingEvents[v._id];
              return (
                <div key={v._id} className="video-card" onClick={() => navigate(`/library/${v._id}`)}>
                  <div className="video-thumbnail">
                    <Film size={40} />
                    {liveProgress?.status === 'processing' && (
                      <div className="thumbnail-processing-overlay">
                        <RefreshCw size={22} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-primary)' }} />
                        <div className="progress-bar" style={{ width: '80%', marginTop: 8 }}>
                          <div className="progress-fill" style={{ width: `${liveProgress.progress}%` }} />
                        </div>
                      </div>
                    )}
                    {v.sensitivityResult?.classification === 'flagged' && (
                      <div className="flagged-overlay"><AlertTriangle size={20} /></div>
                    )}
                  </div>
                  <div className="video-card-body">
                    <div className="video-card-title">{v.title}</div>
                    <div className="video-card-meta">
                      <span>{(v.fileSize / (1024 * 1024)).toFixed(1)} MB</span>
                      <span>·</span>
                      <span>{formatDistanceToNow(new Date(v.createdAt), { addSuffix: true })}</span>
                      {v.category && v.category !== 'Uncategorised' && <><span>·</span><span>{v.category}</span></>}
                    </div>
                    {v.tags?.length > 0 && (
                      <div style={{ marginTop: 6, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {v.tags.slice(0, 3).map((t) => (
                          <span key={t} style={{ fontSize: 11, padding: '2px 7px', background: 'var(--bg-elevated)', borderRadius: 100, color: 'var(--text-muted)' }}>#{t}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="video-card-footer">
                    {getStatusBadge(v)}
                    <div style={{ display: 'flex', gap: 4 }} onClick={(e) => e.stopPropagation()}>
                      <button className="btn btn-ghost btn-sm" title="Watch" onClick={(e) => { e.stopPropagation(); navigate(`/library/${v._id}`); }}><Eye size={14} /></button>
                      {isEditor && v.status === 'failed' && (
                        <button className="btn btn-ghost btn-sm" title="Reprocess" onClick={(e) => handleReprocess(v._id, e)}><RotateCcw size={14} /></button>
                      )}
                      {isEditor && (
                        <button className="btn btn-danger btn-sm" title="Delete" disabled={deleting === v._id} onClick={(e) => handleDelete(v._id, e)}>
                          {deleting === v._id ? <div className="spinner spinner-sm" /> : <Trash2 size={14} />}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {pages > 1 && (
          <div className="pagination">
            {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
              <button key={p} className={`btn ${p === page ? 'btn-primary' : 'btn-secondary'} btn-sm`} onClick={() => setPage(p)}>{p}</button>
            ))}
          </div>
        )}
      </div>

      <style>{`
        .page-header { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 32px; gap: 16px; flex-wrap: wrap; }
        .page-title { font-size: 28px; font-weight: 800; letter-spacing: -0.02em; margin-bottom: 4px; }
        .page-subtitle { color: var(--text-secondary); font-size: 15px; }
        .filters-bar { padding: 16px 20px; display: flex; flex-direction: column; gap: 12px; }
        .search-wrap { position: relative; }
        .search-icon { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); color: var(--text-muted); pointer-events: none; }
        .search-input { padding-left: 40px; }
        .filter-chips { display: flex; flex-wrap: wrap; gap: 12px; }
        .filter-group { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
        .chip { padding: 5px 12px; border-radius: 100px; font-size: 12px; font-weight: 600; border: 1px solid var(--border-color); background: var(--bg-secondary); color: var(--text-secondary); transition: var(--transition); }
        .chip:hover { border-color: var(--border-hover); color: var(--text-primary); }
        .chip.active { background: var(--accent-primary); border-color: var(--accent-primary); color: white; }
        .thumbnail-processing-overlay { position: absolute; inset: 0; background: rgba(0,0,0,0.65); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; }
        .flagged-overlay { position: absolute; top: 10px; right: 10px; background: rgba(239,68,68,0.85); color: white; padding: 4px 8px; border-radius: var(--radius-sm); }
        .pagination { display: flex; gap: 6px; justify-content: center; margin-top: 32px; flex-wrap: wrap; }
      `}</style>
    </AppLayout>
  );
};

export default VideoLibrary;
