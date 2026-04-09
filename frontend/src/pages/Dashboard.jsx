import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { videosAPI, usersAPI } from '../services/api';
import { AppLayout } from '../components/Sidebar';
import {
  Film, Upload, Shield, Users, TrendingUp, CheckCircle,
  AlertTriangle, Clock, RefreshCw, ArrowRight, Zap
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

const StatCard = ({ icon: Icon, label, value, color, bg }) => (
  <div className="stat-card fade-in">
    <div className="stat-icon" style={{ background: bg, color }}>
      <Icon size={22} />
    </div>
    <div className="stat-value" style={{ color }}>{value ?? <div className="spinner spinner-sm" />}</div>
    <div className="stat-label">{label}</div>
  </div>
);

const Dashboard = () => {
  const { user, isAdmin, isEditor } = useAuth();
  const { processingEvents } = useSocket();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [recentVideos, setRecentVideos] = useState([]);
  const [loading, setLoading] = useState(true);

  const activeProcessing = Object.entries(processingEvents).filter(
    ([, e]) => e.status === 'processing'
  );

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [videosRes, statsRes] = await Promise.allSettled([
          videosAPI.list({ limit: 6, sort: '-createdAt' }),
          isAdmin ? usersAPI.stats() : null,
        ]);
        if (videosRes.status === 'fulfilled') setRecentVideos(videosRes.value.data.videos || []);
        if (statsRes.status === 'fulfilled' && statsRes.value) setStats(statsRes.value.data.stats);
        else if (!isAdmin) {
          const vids = videosRes.status === 'fulfilled' ? videosRes.value.data : { total: 0, videos: [] };
          const safe = vids.videos?.filter(v => v.sensitivityResult?.classification === 'safe').length || 0;
          const flagged = vids.videos?.filter(v => v.sensitivityResult?.classification === 'flagged').length || 0;
          setStats({ totalVideos: vids.total ?? 0, safeVideos: safe, flaggedVideos: flagged, processingVideos: activeProcessing.length });
        }
      } catch {
        toast.error('Failed to load dashboard data');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [isAdmin]);

  const getClassBadge = (v) => {
    const cls = v.sensitivityResult?.classification;
    if (cls === 'safe') return <span className="badge badge-safe">✓ Safe</span>;
    if (cls === 'flagged') return <span className="badge badge-flagged">⚠ Flagged</span>;
    if (v.status === 'processing' || v.status === 'queued') return <span className="badge badge-processing pulse">Processing</span>;
    return <span className="badge badge-pending">Pending</span>;
  };

  return (
    <AppLayout>
      <div className="page fade-in">
        {/* Header */}
        <div className="page-header">
          <div>
            <h1 className="page-title">
              Good {new Date().getHours() < 12 ? 'morning' : 'afternoon'},{' '}
              <span style={{ color: 'var(--accent-primary)' }}>{user?.name?.split(' ')[0]}</span> 👋
            </h1>
            <p className="page-subtitle">Here's what's happening with your videos today.</p>
          </div>
          {isEditor && (
            <button id="dash-upload-btn" className="btn btn-primary" onClick={() => navigate('/upload')}>
              <Upload size={16} /> Upload Video
            </button>
          )}
        </div>

        {/* Stats */}
        <div className="grid-4" style={{ marginBottom: 32 }}>
          <StatCard icon={Film} label="Total Videos" value={stats?.totalVideos} color="var(--accent-primary)" bg="rgba(108,99,255,0.15)" />
          <StatCard icon={CheckCircle} label="Safe Videos" value={stats?.safeVideos} color="var(--accent-success)" bg="rgba(34,211,165,0.15)" />
          <StatCard icon={AlertTriangle} label="Flagged Videos" value={stats?.flaggedVideos} color="var(--accent-danger)" bg="rgba(239,68,68,0.15)" />
          {isAdmin
            ? <StatCard icon={Users} label="Active Users" value={stats?.totalUsers} color="var(--accent-warning)" bg="rgba(245,158,11,0.15)" />
            : <StatCard icon={Clock} label="Processing" value={stats?.processingVideos ?? activeProcessing.length} color="var(--accent-warning)" bg="rgba(245,158,11,0.15)" />
          }
        </div>

        {/* Active processing */}
        {activeProcessing.length > 0 && (
          <div className="card" style={{ marginBottom: 24, borderColor: 'rgba(108,99,255,0.3)', background: 'rgba(108,99,255,0.05)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
              <Zap size={18} style={{ color: 'var(--accent-primary)' }} />
              <h3 style={{ fontSize: 16, fontWeight: 700 }}>Live Processing ({activeProcessing.length})</h3>
            </div>
            {activeProcessing.map(([videoId, ev]) => (
              <div key={videoId} style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>{ev.message}</span>
                  <span style={{ fontWeight: 700, color: 'var(--accent-primary)' }}>{ev.progress}%</span>
                </div>
                <div className="progress-bar">
                  <div className="progress-fill" style={{ width: `${ev.progress}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Recent Videos */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700 }}>Recent Videos</h2>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/library')}>
            View all <ArrowRight size={14} />
          </button>
        </div>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
            <div className="spinner" />
          </div>
        ) : recentVideos.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🎬</div>
            <h3>No videos yet</h3>
            <p>Upload your first video to get started</p>
            {isEditor && (
              <button className="btn btn-primary" style={{ marginTop: 20 }} onClick={() => navigate('/upload')}>
                <Upload size={16} /> Upload Video
              </button>
            )}
          </div>
        ) : (
          <div className="grid-3">
            {recentVideos.map((v) => (
              <div key={v._id} className="video-card" onClick={() => navigate(`/library/${v._id}`)}>
                <div className="video-thumbnail">
                  <Film size={40} />
                  {/* processing overlay */}
                  {processingEvents[v._id] && processingEvents[v._id].status === 'processing' && (
                    <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                      <RefreshCw size={24} style={{ color: 'var(--accent-primary)', animation: 'spin 1s linear infinite' }} />
                      <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{processingEvents[v._id].progress}%</span>
                    </div>
                  )}
                </div>
                <div className="video-card-body">
                  <div className="video-card-title">{v.title}</div>
                  <div className="video-card-meta">
                    <span>{(v.fileSize / (1024 * 1024)).toFixed(1)} MB</span>
                    <span>·</span>
                    <span>{formatDistanceToNow(new Date(v.createdAt), { addSuffix: true })}</span>
                  </div>
                </div>
                <div className="video-card-footer">
                  {getClassBadge(v)}
                  <span className="badge badge-processing" style={{ fontSize: 11 }}>{v.status}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <style>{`
        .page-header { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 32px; gap: 16px; flex-wrap: wrap; }
        .page-title { font-size: 28px; font-weight: 800; letter-spacing: -0.02em; margin-bottom: 4px; }
        .page-subtitle { color: var(--text-secondary); font-size: 15px; }
      `}</style>
    </AppLayout>
  );
};

export default Dashboard;
