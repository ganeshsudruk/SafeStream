import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Zap, Mail, Lock, Eye, EyeOff, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';

const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password) { setError('Please fill in all fields.'); return; }
    setLoading(true);
    try {
      await login(form.email, form.password);
      toast.success('Welcome back! 👋');
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-bg" />
      <div className="auth-container fade-in">
        <div className="auth-logo">
          <div className="auth-logo-icon"><Zap size={28} /></div>
          <h1 className="auth-brand">SafeStream</h1>
        </div>
        <div className="auth-card">
          <div className="auth-header">
            <h2>Welcome back</h2>
            <p>Sign in to your account to continue</p>
          </div>

          {error && (
            <div className="alert alert-error">
              <AlertCircle size={16} />{error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <div className="input-icon-wrap">
                <Mail size={16} className="input-icon" />
                <input
                  id="login-email"
                  type="email"
                  name="email"
                  className={`form-input input-with-icon ${error ? 'error' : ''}`}
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={handleChange}
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <div className="input-icon-wrap">
                <Lock size={16} className="input-icon" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  className={`form-input input-with-icon input-with-right-icon ${error ? 'error' : ''}`}
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="input-icon-right"
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button id="login-submit" type="submit" className="btn btn-primary btn-full btn-lg" disabled={loading}>
              {loading ? <><div className="spinner spinner-sm" />Signing in...</> : 'Sign In'}
            </button>
          </form>

          <div className="divider">or</div>

          <div className="auth-demo-accounts">
            <p className="demo-label">Quick demo logins</p>
            <div className="demo-btns">
              {[
                { label: 'Admin', email: 'admin@safestream.com', role: 'admin' },
                { label: 'Editor', email: 'editor@safestream.com', role: 'editor' },
                { label: 'Viewer', email: 'viewer@safestream.com', role: 'viewer' },
              ].map(({ label, email, role }) => (
                <button
                  key={role}
                  className={`btn btn-secondary btn-sm demo-btn badge-${role}`}
                  onClick={() => setForm({ email, password: 'password123' })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <p className="auth-switch">
            Don't have an account? <Link to="/register">Create one</Link>
          </p>
        </div>
      </div>

      <style>{`
        .auth-page { min-height: 100vh; display: flex; align-items: center; justify-content: center; position: relative; padding: 20px; }
        .auth-bg {
          position: fixed; inset: 0; z-index: 0;
          background: radial-gradient(ellipse 80% 60% at 50% -10%, rgba(108,99,255,0.25) 0%, transparent 60%),
                      radial-gradient(ellipse 40% 40% at 90% 90%, rgba(255,101,132,0.12) 0%, transparent 60%),
                      var(--bg-primary);
        }
        .auth-container { position: relative; z-index: 1; width: 100%; max-width: 420px; }
        .auth-logo { display: flex; align-items: center; gap: 12px; justify-content: center; margin-bottom: 32px; }
        .auth-logo-icon {
          width: 48px; height: 48px; border-radius: 14px;
          background: linear-gradient(135deg, var(--accent-primary), #a78bfa);
          display: flex; align-items: center; justify-content: center; color: white;
          box-shadow: var(--shadow-glow);
        }
        .auth-brand { font-size: 28px; font-weight: 800; letter-spacing: -0.03em; }
        .auth-card {
          background: var(--bg-card);
          border: 1px solid var(--border-color);
          border-radius: var(--radius-xl);
          padding: 36px;
          box-shadow: var(--shadow-lg);
        }
        .auth-header { margin-bottom: 28px; }
        .auth-header h2 { font-size: 24px; font-weight: 800; margin-bottom: 6px; }
        .auth-header p { color: var(--text-secondary); font-size: 15px; }
        .input-icon-wrap { position: relative; }
        .input-icon { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); color: var(--text-muted); pointer-events: none; }
        .input-with-icon { padding-left: 42px; }
        .input-with-right-icon { padding-right: 42px; }
        .input-icon-right { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); background: none; color: var(--text-muted); padding: 4px; }
        .input-icon-right:hover { color: var(--text-primary); }
        .auth-demo-accounts { background: var(--bg-secondary); border-radius: var(--radius-md); padding: 16px; }
        .demo-label { font-size: 12px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 10px; }
        .demo-btns { display: flex; gap: 8px; flex-wrap: wrap; }
        .demo-btn { font-size: 12px; }
        .auth-switch { text-align: center; font-size: 14px; color: var(--text-secondary); margin-top: 20px; }
        .auth-switch a { color: var(--accent-primary); font-weight: 600; }
        .auth-switch a:hover { text-decoration: underline; }
      `}</style>
    </div>
  );
};

export default Login;
