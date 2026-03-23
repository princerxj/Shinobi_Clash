import { useEffect, useRef, useCallback, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useGame } from '../../hooks/useGame';
import styles from './Game.module.scss';

// Import videos
import narutoVid from '../../assets/naruto.mp4';
import sasukeVid from '../../assets/sasuke.mp4';

export default function Game() {
  const { code } = useParams();
  const navigate  = useNavigate();
  const { user }  = useAuth();

  const {
    gamePhase, countdown, myRole, roomInfo, hp, chargeVal,
    jutsuPos, jutsuVisible, lastHit, gameOver, opponent,
    startCharge, releaseCharge, markReady, surrender, leaveRoom,
  } = useGame(code);

  const bgCanvasRef = useRef(null);
  const arenaRef    = useRef(null);
  const animRef     = useRef(null);
  const nVidRef     = useRef(null);
  const sVidRef     = useRef(null);

  const [dmgNums, setDmgNums]   = useState([]);
  const [isFlash, setIsFlash]   = useState(false);
  const [flashColor, setFlashColor] = useState('');
  const [isReady, setIsReady]   = useState(false);

  // Keyboard input
  const handleKeyDown = useCallback((e) => {
    if (e.code === 'Space') { e.preventDefault(); startCharge(); }
  }, [startCharge]);

  const handleKeyUp = useCallback((e) => {
    if (e.code === 'Space') releaseCharge();
  }, [releaseCharge]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup',   handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup',   handleKeyUp);
    };
  }, [handleKeyDown, handleKeyUp]);

  // Flash on hit
  useEffect(() => {
    if (!lastHit) return;
    const color = lastHit.clash
      ? 'rgba(255,255,255,0.28)'
      : lastHit.target === 'host'
        ? 'rgba(100,80,255,0.28)'
        : 'rgba(255,120,0,0.28)';
    setFlashColor(color);
    setIsFlash(true);
    setTimeout(() => setIsFlash(false), 500);

    // Spawn dmg number
    const isMyHit = lastHit.target === myRole || lastHit.clash;
    setDmgNums(prev => [
      ...prev,
      {
        id: lastHit.id,
        dmg: lastHit.damage,
        clash: lastHit.clash,
        left: lastHit.clash ? 48 : lastHit.target === 'host' ? 15 : 72,
        top: 25 + Math.random() * 30,
      }
    ]);
    setTimeout(() => setDmgNums(prev => prev.filter(d => d.id !== lastHit.id)), 950);

    // Shake
    if (arenaRef.current) {
      arenaRef.current.classList.remove(styles.shake);
      void arenaRef.current.offsetWidth;
      arenaRef.current.classList.add(styles.shake);
    }
  }, [lastHit, myRole]);

  // Background canvas animation
  useEffect(() => {
    const canvas = bgCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const draw = () => {
      const W = window.innerWidth, H = window.innerHeight;
      canvas.width = W; canvas.height = H;
      ctx.clearRect(0, 0, W, H);

      // Left glow
      const gN = chargeVal[0];
      if (gN > 0) {
        const g = ctx.createRadialGradient(W*0.15, H*0.5, 0, W*0.15, H*0.5, W*0.42);
        g.addColorStop(0, `rgba(255,100,0,${gN * 0.14})`);
        g.addColorStop(1, 'transparent');
        ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
      }

      // Right glow
      const gS = chargeVal[1];
      if (gS > 0) {
        const g2 = ctx.createRadialGradient(W*0.85, H*0.5, 0, W*0.85, H*0.5, W*0.42);
        g2.addColorStop(0, `rgba(90,50,255,${gS * 0.14})`);
        g2.addColorStop(1, 'transparent');
        ctx.fillStyle = g2; ctx.fillRect(0,0,W,H);
      }

      // Jutsu glow trails
      for (let p = 0; p < 2; p++) {
        if (!jutsuVisible[p]) continue;
        const sx = jutsuPos[p] * W, sy = H * 0.5;
        const col = p===0 ? '255,140,0' : '100,80,255';
        const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, 100 + chargeVal[p]*70);
        grad.addColorStop(0, `rgba(${col},0.22)`);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad; ctx.fillRect(0,0,W,H);
      }

      animRef.current = requestAnimationFrame(draw);
    };

    draw();
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current); };
  }, [chargeVal, jutsuPos, jutsuVisible]);

  // Position jutsu videos
  useEffect(() => {
    const W = window.innerWidth, H = window.innerHeight;
    if (nVidRef.current) {
      nVidRef.current.style.left    = `${jutsuPos[0] * W}px`;
      nVidRef.current.style.top     = `${H * 0.5}px`;
      nVidRef.current.style.display = jutsuVisible[0] ? 'block' : 'none';
    }
    if (sVidRef.current) {
      sVidRef.current.style.left    = `${jutsuPos[1] * W}px`;
      sVidRef.current.style.top     = `${H * 0.5}px`;
      sVidRef.current.style.display = jutsuVisible[1] ? 'block' : 'none';
    }
  }, [jutsuPos, jutsuVisible]);

  const handleReady = () => {
    setIsReady(true);
    markReady();
  };

  const handleLeave = () => {
    leaveRoom();
    navigate('/lobby');
  };

  // Determine display names
  const hostName  = roomInfo?.host?.username  || 'Waiting…';
  const guestName = roomInfo?.guest?.username || 'Waiting…';
  const hostAvatar  = roomInfo?.host?.avatar  === 'sasuke' ? '⚡' : '🍥';
  const guestAvatar = roomInfo?.guest?.avatar === 'sasuke' ? '⚡' : '🍥';

  const myIdx   = myRole === 'host' ? 0 : 1;
  const myCharge = chargeVal[myIdx];

  return (
    <div ref={arenaRef} className={styles.arena}>
      <canvas ref={bgCanvasRef} className={styles.bgCanvas} />

      {/* Panels */}
      <div className={styles.panelLeft}  style={{ opacity: 0.5 + chargeVal[0] * 1.5 }} />
      <div className={styles.panelRight} style={{ opacity: 0.5 + chargeVal[1] * 1.5 }} />
      <div className={styles.divider} />

      {/* Portrait watermarks */}
      <div className={`${styles.portrait} ${styles.portraitN}`}>N</div>
      <div className={`${styles.portrait} ${styles.portraitS}`}>S</div>

      {/* HUD */}
      <div className={styles.hud}>
        <div className={styles.hpBlock}>
          <span className={`${styles.hpName} ${styles.hpNameN}`}>{hostAvatar} {hostName}</span>
          <div className={styles.hpBar}>
            <div className={`${styles.hpFill} ${styles.hpFillN}`} style={{ width: `${hp[0]}%` }} />
          </div>
          <span className={`${styles.hpText} ${styles.hpTextN}`}>{hp[0]} HP</span>
        </div>
        <div className={styles.hudCenter}>
          <span className={styles.roundLabel}>Arena</span>
          <span className={styles.roundNum}>{code}</span>
        </div>
        <div className={styles.hpBlock}>
          <span className={`${styles.hpName} ${styles.hpNameS}`}>{guestName} {guestAvatar}</span>
          <div className={styles.hpBar}>
            <div className={`${styles.hpFill} ${styles.hpFillS}`} style={{ width: `${hp[1]}%` }} />
          </div>
          <span className={`${styles.hpText} ${styles.hpTextS}`}>{hp[1]} HP</span>
        </div>
      </div>

      {/* Charge bars */}
      <div className={`${styles.chargeZone} ${styles.chargeLeft}`}>
        <span className={`${styles.chargeLabel} ${styles.chargeLabelN}`}>Chakra</span>
        <div className={styles.chargeBar}>
          <div className={`${styles.chargeFill} ${styles.chargeFillN}`} style={{ height: `${chargeVal[0]*100}%` }} />
        </div>
        <span className={`${styles.chargePct} ${styles.chargePctN}`}>{Math.round(chargeVal[0]*100)}%</span>
        <div className={`${styles.chargeKey} ${styles.chargeKeyN}`}><span>SPACE</span></div>
      </div>
      <div className={`${styles.chargeZone} ${styles.chargeRight}`}>
        <span className={`${styles.chargeLabel} ${styles.chargeLabelS}`}>Chakra</span>
        <div className={styles.chargeBar}>
          <div className={`${styles.chargeFill} ${styles.chargeFillS}`} style={{ height: `${chargeVal[1]*100}%` }} />
        </div>
        <span className={`${styles.chargePct} ${styles.chargePctS}`}>{Math.round(chargeVal[1]*100)}%</span>
        <div className={`${styles.chargeKey} ${styles.chargeKeyS}`}><span>SPACE</span></div>
      </div>

      {/* Jutsu Videos */}
      <video ref={nVidRef} className={`${styles.jutsu} ${styles.jutsuN}`}
        src={narutoVid} muted loop playsInline autoPlay />
      <video ref={sVidRef} className={`${styles.jutsu} ${styles.jutsuS}`}
        src={sasukeVid} muted loop playsInline autoPlay />

      {/* Damage numbers */}
      {dmgNums.map(d => (
        <div key={d.id} className={styles.dmgNum}
          style={{ left: `${d.left}%`, top: `${d.top}%`, color: d.clash ? '#fff' : (d.left < 50 ? '#ffb300' : '#9b8fff') }}>
          {d.clash && '💥'}{d.dmg}
        </div>
      ))}

      {/* Hit flash */}
      {isFlash && <div className={styles.flash} style={{ background: flashColor }} />}

      {/* ── WAITING OVERLAY ── */}
      {(gamePhase === 'waiting') && (
        <div className={styles.overlay}>
          <div className={styles.overlayCard}>
            <h2 className={styles.overlayTitle}>Battle Room</h2>
            <div className={styles.roomCodeDisplay}>{code}</div>
            <button className={styles.copyCodeBtn} onClick={() => navigator.clipboard.writeText(code)}>
              ⧉ Copy Code
            </button>
            <div className={styles.waitPlayers}>
              <div className={styles.waitPlayer}>
                <div className={styles.waitAvatar}>{hostAvatar}</div>
                <span className={styles.waitName}>{hostName}</span>
                <span className={styles.waitRole}>Host</span>
              </div>
              <div className={styles.waitVs}>VS</div>
              <div className={styles.waitPlayer}>
                <div className={`${styles.waitAvatar} ${!roomInfo?.guest ? styles.waitAvatarEmpty : ''}`}>
                  {roomInfo?.guest ? guestAvatar : '?'}
                </div>
                <span className={styles.waitName}>{guestName}</span>
                <span className={styles.waitRole}>Guest</span>
              </div>
            </div>

            {roomInfo?.guest ? (
              !isReady ? (
                <button className={styles.readyBtn} onClick={handleReady}>⚔ Ready!</button>
              ) : (
                <p className={styles.waitingText}>Waiting for opponent…</p>
              )
            ) : (
              <p className={styles.waitingText}>Waiting for opponent to join…</p>
            )}

            <button className={styles.leaveBtn} onClick={handleLeave}>← Leave</button>
          </div>
        </div>
      )}

      {/* ── COUNTDOWN OVERLAY ── */}
      {gamePhase === 'countdown' && (
        <div className={styles.overlay}>
          <div className={styles.countdownNum}>{countdown}</div>
          <p className={styles.countdownText}>Get Ready!</p>
        </div>
      )}

      {/* ── GAME OVER OVERLAY ── */}
      {gamePhase === 'over' && gameOver && (
        <div className={styles.overlay}>
          <div className={styles.resultCard}>
            <p className={styles.resultLabel}>
              {gameOver.reason === 'disconnect' ? 'Opponent Disconnected' : 'Battle Over'}
            </p>
            <div className={`${styles.winnerName} ${gameOver.winner === 'host' ? styles.winnerN : gameOver.winner === 'guest' ? styles.winnerS : styles.winnerDraw}`}>
              {gameOver.winner === 'draw'
                ? '⚖ Draw!'
                : gameOver.winner === myRole
                  ? '🏆 Victory!'
                  : '💀 Defeated'}
            </div>
            {gameOver.winner !== 'draw' && (
              <p className={styles.resultSub}>
                {gameOver.winner === myRole
                  ? `${myRole === 'host' ? hostName : guestName} wins`
                  : `${gameOver.winner === 'host' ? hostName : guestName} wins`}
              </p>
            )}
            <div className={styles.finalHp}>
              <span>{hostName}: {gameOver.finalHp?.[0]} HP</span>
              <span>{guestName}: {gameOver.finalHp?.[1]} HP</span>
            </div>
            <div className={styles.resultBtns}>
              <button className={styles.readyBtn} onClick={handleLeave}>← Back to Lobby</button>
            </div>
          </div>
        </div>
      )}

      {/* Surrender button (during game) */}
      {gamePhase === 'playing' && (
        <button className={styles.surrenderBtn} onClick={surrender}>⚑ Surrender</button>
      )}
    </div>
  );
}
