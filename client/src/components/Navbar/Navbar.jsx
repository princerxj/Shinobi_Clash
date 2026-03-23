import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import styles from './Navbar.module.scss';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <nav className={styles.nav}>
      <Link to="/lobby" className={styles.logo}>Shinobi Clash</Link>
      {user && (
        <div className={styles.right}>
          <div className={styles.avatar}>
            {user.avatar === 'naruto' ? '🍥' : '⚡'}
          </div>
          <span className={styles.username}>{user.username}</span>
          <div className={styles.stats}>
            <span className={styles.statItem}><span className={styles.statW}>W</span>{user.stats?.wins ?? 0}</span>
            <span className={styles.statItem}><span className={styles.statL}>L</span>{user.stats?.losses ?? 0}</span>
          </div>
          <button className={styles.logoutBtn} onClick={handleLogout}>Logout</button>
        </div>
      )}
    </nav>
  );
}
