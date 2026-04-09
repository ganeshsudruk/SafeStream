import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Zap, User, Mail, Lock, Building2, Eye, EyeOff, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';

const Register = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '', organisation: '', role: 'editor' });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError('');
  };

  const validate = () => {
    if (!form.name.trim()) return 'Full name is required.';
    if (!form.email.trim()) return 'Email is required.';
    if (form.password.length < 6) return 'Password must be at least 6 characters.';
    if (form.password !== form.confirmPassword) return 'Passwords do not match.';
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationError = validate();
    if (validationError) { setError(validationError); return; }
    setLoading(true);
    try {
      await register({ name: form.name, email: form.email, password: form.password, role: form.role, organisation: form.organisation || 'default' });
      toast.success('Account created! Welcome to SafeStream 🚀');
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-bg" />
      <div className="auth-container fade-in" style={{ maxWidth: 480 }}>
        <div className="auth-logo">
          <div className="auth-logo-icon"><Zap size={28} /></div>
          <h1 className="auth-brand">SafeStream</h1>
        </div>
        <div className="auth-card">
          <div className="auth-header">
            <h2>Create your account</h2>
            <p>Join SafeStream to manage your video content</p>
          </div>

          {error && <div className="alert alert-error"><AlertCircle size={16} />{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="grid-2" style={{ gap: 16 }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Full Name</label>
                <div className="input-icon-wrap">
                  <User size={16} className="input-icon" />
                  <input id="reg-name" type="text" name="name" className="form-input input-with-icon" placeholder="John Doe" value={form.name} onChange={handleChange} />
                </div>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Organisation</label>
                <div className="input-icon-wrap">
                  <Building2 size={16} className="input-icon" />
                  <input id="reg-org" type="text" name="organisation" className="form-input input-with-icon" placeholder="Acme Corp" value={form.organisation} onChange={handleChange} />
                </div>
              </div>
            </div>

            <div className="form-group" style={{ marginTop: 16 }}>
              <label className="form-label">Email Address</label>
              <div className="input-icon-wrap">
                <Mail size={16} className="input-icon" />
                <input id="reg-email" type="email" name="email" className="form-input input-with-icon" placeholder="you@example.com" value={form.email} onChange={handleChange} />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Role</label>
              <select id="reg-role" name="role" className="form-input" value={form.role} onChange={handleChange}>
                <option value="viewer">Viewer — Read-only access</option>
                <option value="editor">Editor — Upload & manage videos</option>
              </select>
            </div>

            <div className="grid-2" style={{ gap: 16 }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Password</label>
                <div className="input-icon-wrap">
                  <Lock size={16} className="input-icon" />
                  <input id="reg-password" type={showPass ? 'text' : 'password'} name="password" className="form-input input-with-icon input-with-right-icon" placeholder="Min 6 chars" value={form.password} onChange={handleChange} />
                  <button type="button" className="input-icon-right" onClick={() => setShowPass(v => !v)}>
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Confirm Password</label>
                <div className="input-icon-wrap">
                  <Lock size={16} className="input-icon" />
                  <input id="reg-confirm-password" type={showPass ? 'text' : 'password'} name="confirmPassword" className="form-input input-with-icon" placeholder="Repeat password" value={form.confirmPassword} onChange={handleChange} />
                </div>
              </div>
            </div>

            <button id="reg-submit" type="submit" className="btn btn-primary btn-full btn-lg" style={{ marginTop: 24 }} disabled={loading}>
              {loading ? <><div className="spinner spinner-sm" />Creating account...</> : 'Create Account'}
            </button>
          </form>

          <p className="auth-switch" style={{ marginTop: 20 }}>
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </div>

      <style>{`
        .auth-page { min-height: 100vh; display: flex; align-items: center; justify-content: center; position: relative; padding: 20px; }
        .auth-bg { position: fixed; inset: 0; z-index: 0; background: radial-gradient(ellipse 80% 60% at 50% -10%, rgba(108,99,255,0.25) 0%, transparent 60%), var(--bg-primary); }
        .auth-container { position: relative; z-index: 1; width: 100%; }
        .auth-logo { display: flex; align-items: center; gap: 12px; justify-content: center; margin-bottom: 32px; }
        .auth-logo-icon { width: 48px; height: 48px; border-radius: 14px; background: linear-gradient(135deg, var(--accent-primary), #a78bfa); display: flex; align-items: center; justify-content: center; color: white; box-shadow: var(--shadow-glow); }
        .auth-brand { font-size: 28px; font-weight: 800; letter-spacing: -0.03em; }
        .auth-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius-xl); padding: 36px; box-shadow: var(--shadow-lg); }
        .auth-header { margin-bottom: 28px; }
        .auth-header h2 { font-size: 24px; font-weight: 800; margin-bottom: 6px; }
        .auth-header p { color: var(--text-secondary); font-size: 15px; }
        .input-icon-wrap { position: relative; }
        .input-icon { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); color: var(--text-muted); pointer-events: none; }
        .input-with-icon { padding-left: 42px; }
        .input-with-right-icon { padding-right: 42px; }
        .input-icon-right { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); background: none; color: var(--text-muted); padding: 4px; }
        .auth-switch { text-align: center; font-size: 14px; color: var(--text-secondary); }
        .auth-switch a { color: var(--accent-primary); font-weight: 600; }
      `}</style>
    </div>
  );
};

export default Register;
