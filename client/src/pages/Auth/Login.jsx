import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import styles from './Login.module.scss';

export default function Login() {
  const [form, setForm]     = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [serverErr, setServerErr] = useState('');
  const canvasRef = useRef(null);
  const { login } = useAuth();
  const navigate  = useNavigate();

  // Particle canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let raf;
    const particles = Array.from({ length: 55 }, () => ({
      x: Math.random() * canvas.offsetWidth,
      y: Math.random() * canvas.offsetHeight,
      r: 0.6 + Math.random() * 1.8,
      vx: (Math.random() - 0.5) * 0.3,
      vy: -0.15 - Math.random() * 0.35,
      alpha: Math.random(),
      color: Math.random() > 0.5 ? '#ff8c00' : '#7b6fff',
    }));

    const resize = () => {
      canvas.width  = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        ctx.globalAlpha = p.alpha * 0.7;
        ctx.fillStyle   = p.color;
        ctx.shadowBlur  = 8;
        ctx.shadowColor = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        p.x += p.vx; p.y += p.vy;
        p.alpha += 0.005 * (Math.random() > 0.5 ? 1 : -1);
        p.alpha = Math.max(0.1, Math.min(1, p.alpha));
        if (p.y < 0) { p.y = canvas.height; p.x = Math.random() * canvas.width; }
      }
      ctx.globalAlpha = 1;
      ctx.shadowBlur  = 0;
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, []);

  const validate = () => {
    const e = {};
    if (!form.email) e.email = 'Email required';
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = 'Invalid email';
    if (!form.password) e.password = 'Password required';
    return e;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setLoading(true); setServerErr('');
    try {
      const res = await api.post('/api/auth/login', form);
      login(res.data.user, res.data.token);
      navigate('/lobby');
    } catch (err) {
      setServerErr(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const set = (field) => (e) => {
    setForm(f => ({ ...f, [field]: e.target.value }));
    setErrors(er => ({ ...er, [field]: '' }));
  };

  return (
    <div className={styles.page}>
      <div className={styles.visual}>
        <canvas ref={canvasRef} className={styles.particles} />
        <div className={styles.logoWrap}>
          <h1 className={styles.logo}>Shinobi<br />Clash</h1>
          <p className={styles.tagline}>Battle of Fate</p>
        </div>
        <div className={styles.visualDivider} />
      </div>

      <div className={styles.formPanel}>
        <div className={styles.card}>
          <h2 className={styles.title}>Welcome Back</h2>
          <p className={styles.subtitle}>Sign in to enter the arena</p>

          {serverErr && <div className={styles.serverError}>{serverErr}</div>}

          <form onSubmit={handleSubmit} className={styles.form} noValidate>
            <div className={styles.field}>
              <label className={styles.label}>Email</label>
              <input
                className={`${styles.input} ${errors.email ? styles.inputError : ''}`}
                type="email" value={form.email} onChange={set('email')}
                placeholder="ninja@leaf.village" autoComplete="email"
              />
              {errors.email && <span className={styles.error}>{errors.email}</span>}
            </div>

            <div className={styles.field}>
              <label className={styles.label}>Password</label>
              <input
                className={`${styles.input} ${errors.password ? styles.inputError : ''}`}
                type="password" value={form.password} onChange={set('password')}
                placeholder="••••••••" autoComplete="current-password"
              />
              {errors.password && <span className={styles.error}>{errors.password}</span>}
            </div>

            <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={loading}>
              {loading ? 'Entering…' : '⚔ Enter Arena'}
            </button>
          </form>

          <p className={styles.link}>
            No account?{' '}
            <Link to="/register" className={styles.linkAnchor}>Register here</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
