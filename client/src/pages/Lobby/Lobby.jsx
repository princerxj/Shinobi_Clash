import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/Navbar/Navbar';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import api from '../../services/api';
import styles from './Lobby.module.scss';

export default function Lobby() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const navigate   = useNavigate();

  const [rooms, setRooms]         = useState([]);
  const [joinCode, setJoinCode]   = useState('');
  const [createdCode, setCreatedCode] = useState('');
  const [joinErr, setJoinErr]     = useState('');
  const [creating, setCreating]   = useState(false);
  const [joining, setJoining]     = useState(false);
  const [copied, setCopied]       = useState(false);

  const fetchRooms = useCallback(async () => {
    try {
      const res = await api.get('/api/rooms/list');
      setRooms(res.data);
    } catch {}
  }, []);

  useEffect(() => {
    fetchRooms();
    const interval = setInterval(fetchRooms, 8000);
    return () => clearInterval(interval);
  }, [fetchRooms]);

  // Socket listeners for lobby updates
  useEffect(() => {
    if (!socket) return;
    socket.on('room:playerJoined', () => fetchRooms());
    return () => socket.off('room:playerJoined');
  }, [socket, fetchRooms]);

  const handleCreate = async () => {
    setCreating(true);
    try {
      const res = await api.post('/api/rooms/create');
      const code = res.data.room.code;
      setCreatedCode(code);
      // Join socket room then navigate
      if (socket) socket.emit('room:join', { roomCode: code });
      navigate(`/game/${code}`);
    } catch (err) {
      console.error(err);
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = async () => {
    const code = joinCode.trim().toUpperCase();
    if (code.length !== 6) { setJoinErr('Enter a valid 6-character code'); return; }
    setJoining(true); setJoinErr('');
    try {
      await api.post('/api/rooms/join', { code });
      if (socket) socket.emit('room:join', { roomCode: code });
      navigate(`/game/${code}`);
    } catch (err) {
      setJoinErr(err.response?.data?.message || 'Could not join room');
    } finally {
      setJoining(false);
    }
  };

  const handleRoomCardClick = (code) => {
    setJoinCode(code);
    setJoinErr('');
  };

  const copyCode = () => {
    navigator.clipboard.writeText(createdCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={styles.page}>
      <Navbar />

      <div className={styles.grid}>
        {/* Left: Create + Join */}
        <div className={styles.leftCol}>
          {/* Create Panel */}
          <div className={styles.panel}>
            <h3 className={styles.panelTitle}>⚔ Create Room</h3>
            <div className={styles.divider} />
            <p className={styles.panelHint}>Host a battle and share the code with a friend.</p>
            <button className={styles.createBtn} onClick={handleCreate} disabled={creating}>
              {creating ? 'Creating…' : '✦ Create New Room'}
            </button>
            {createdCode && (
              <div className={styles.codeBox}>
                <p className={styles.codeLabel}>Your Room Code</p>
                <div className={styles.codeDisplay}>{createdCode}</div>
                <button className={styles.copyBtn} onClick={copyCode}>
                  {copied ? '✓ Copied!' : '⧉ Copy Code'}
                </button>
              </div>
            )}
          </div>

          {/* Join Panel */}
          <div className={styles.panel}>
            <h3 className={styles.panelTitle}>🔮 Join Room</h3>
            <div className={styles.divider} />
            <input
              className={`${styles.joinInput} ${joinErr ? styles.inputError : ''}`}
              type="text"
              value={joinCode}
              onChange={e => { setJoinCode(e.target.value.toUpperCase()); setJoinErr(''); }}
              placeholder="ENTER CODE"
              maxLength={6}
            />
            {joinErr && <span className={styles.joinErr}>{joinErr}</span>}
            <button className={styles.joinBtn} onClick={handleJoin} disabled={joining}>
              {joining ? 'Joining…' : '→ Join Arena'}
            </button>
          </div>
        </div>

        {/* Center: Room List */}
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <h3 className={styles.panelTitle}>🏟 Open Rooms</h3>
            <button className={styles.refreshBtn} onClick={fetchRooms}>↻ Refresh</button>
          </div>
          <div className={styles.divider} />
          <div className={styles.roomList}>
            {rooms.length === 0 ? (
              <div className={styles.emptyState}>
                <p>No open rooms.</p>
                <p>Be the first to create one!</p>
              </div>
            ) : (
              rooms.map(room => (
                <div
                  key={room._id}
                  className={styles.roomCard}
                  onClick={() => handleRoomCardClick(room.code)}
                >
                  <div>
                    <div className={styles.roomCode}>{room.code}</div>
                    <div className={styles.roomHost}>
                      {room.host?.avatar === 'naruto' ? '🍥' : '⚡'} {room.host?.username}
                    </div>
                  </div>
                  <div className={styles.roomRight}>
                    <span className={`${styles.roomBadge} ${styles.badgeWaiting}`}>Waiting</span>
                    <span className={styles.roomJoinHint}>Click to join →</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Stats */}
        <div className={styles.panel}>
          <h3 className={styles.panelTitle}>📊 Your Stats</h3>
          <div className={styles.divider} />
          <div className={styles.profileCard}>
            <div className={styles.profileAvatar}>
              {user?.avatar === 'naruto' ? '🍥' : '⚡'}
            </div>
            <div className={styles.profileName}>{user?.username}</div>
            <div className={`${styles.profileTag} ${user?.avatar === 'naruto' ? styles.tagNaruto : styles.tagSasuke}`}>
              {user?.avatar === 'naruto' ? 'Naruto' : 'Sasuke'}
            </div>
          </div>

          <div className={styles.statsGrid}>
            <div className={styles.statCard}>
              <div className={styles.statValue} style={{ color: '#3affa0' }}>{user?.stats?.wins ?? 0}</div>
              <div className={styles.statLabel}>Wins</div>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statValue} style={{ color: '#ff3a3a' }}>{user?.stats?.losses ?? 0}</div>
              <div className={styles.statLabel}>Losses</div>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statValue}>{user?.stats?.draws ?? 0}</div>
              <div className={styles.statLabel}>Draws</div>
            </div>
          </div>

          {(user?.stats?.wins + user?.stats?.losses) > 0 && (
            <div className={styles.winRate}>
              <span className={styles.winRateLabel}>Win Rate</span>
              <span className={styles.winRateValue}>
                {Math.round((user.stats.wins / (user.stats.wins + user.stats.losses)) * 100)}%
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
