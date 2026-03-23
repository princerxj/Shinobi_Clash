import { useEffect, useRef, useCallback, useState } from 'react';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';

export function useGame(roomCode) {
  const { socket } = useSocket();
  const { user }   = useAuth();

  const [gamePhase, setGamePhase]   = useState('waiting'); // waiting | countdown | playing | over
  const [countdown, setCountdown]   = useState(3);
  const [myRole, setMyRole]         = useState(null);       // 'host' | 'guest'
  const [roomInfo, setRoomInfo]     = useState(null);
  const [hp, setHp]                 = useState([100, 100]);
  const [chargeVal, setChargeVal]   = useState([0, 0]);
  const [jutsuPos, setJutsuPos]     = useState([0.04, 0.96]);
  const [jutsuVisible, setJutsuVisible] = useState([false, false]);
  const [lastHit, setLastHit]       = useState(null);     // { target, damage, clash }
  const [gameOver, setGameOver]     = useState(null);     // { winner, reason, finalHp }
  const [opponent, setOpponent]     = useState(null);

  const chargeStartRef = useRef(null);
  const chargeAnimRef  = useRef(null);
  const isChargingRef  = useRef(false);
  const gamePhaseRef   = useRef('waiting');
  gamePhaseRef.current = gamePhase;

  // Join room via socket
  useEffect(() => {
    if (!socket || !roomCode) return;
    socket.emit('room:join', { roomCode });
  }, [socket, roomCode]);

  // Socket event listeners
  useEffect(() => {
    if (!socket) return;

    socket.on('room:state', ({ room, yourRole }) => {
      setMyRole(yourRole);
      setRoomInfo(room);
      if (room.guest) setOpponent(yourRole === 'host' ? room.guest : room.host);
    });

    socket.on('room:playerJoined', ({ user: u }) => {
      setOpponent(u);
      setRoomInfo(prev => prev ? { ...prev, guest: u } : prev);
    });

    socket.on('room:playerLeft', () => {
      if (gamePhaseRef.current === 'playing') {
        // Opponent left mid-game — server will send game:over
      }
      setOpponent(null);
    });

    socket.on('room:opponentReady', () => {
      // Opponent clicked ready
    });

    socket.on('room:bothReady', ({ hostUser, guestUser }) => {
      setGamePhase('countdown');
      let c = 3;
      setCountdown(c);
      const interval = setInterval(() => {
        c--;
        if (c <= 0) {
          clearInterval(interval);
        } else {
          setCountdown(c);
        }
      }, 1000);
    });

    socket.on('game:start', () => {
      setGamePhase('playing');
      setHp([100, 100]);
      setJutsuPos([0.04, 0.96]);
      setJutsuVisible([false, false]);
    });

    socket.on('game:jutsuFired', ({ player, power, startX }) => {
      const idx = player === 'host' ? 0 : 1;
      setJutsuVisible(prev => {
        const n = [...prev]; n[idx] = true; return n;
      });
      setJutsuPos(prev => {
        const n = [...prev]; n[idx] = startX; return n;
      });
    });

    socket.on('game:jutsuUpdate', ({ positions }) => {
      setJutsuPos([...positions]);
    });

    socket.on('game:hit', ({ target, damage, hp: newHp }) => {
      setHp([...newHp]);
      setLastHit({ target, damage, clash: false, id: Date.now() });
      const idx = target === 'host' ? 0 : 1;
      setJutsuVisible(prev => { const n=[...prev]; n[idx===0?1:0]=false; return n; });
    });

    socket.on('game:clash', ({ damage, hp: newHp }) => {
      setHp([...newHp]);
      setLastHit({ target: 'both', damage, clash: true, id: Date.now() });
      setJutsuVisible([false, false]);
    });

    socket.on('game:over', (data) => {
      setGamePhase('over');
      setGameOver(data);
      setJutsuVisible([false, false]);
      if (chargeAnimRef.current) cancelAnimationFrame(chargeAnimRef.current);
      isChargingRef.current = false;
      chargeStartRef.current = null;
    });

    socket.on('error', ({ message }) => console.error('Socket error:', message));

    return () => {
      socket.off('room:state');
      socket.off('room:playerJoined');
      socket.off('room:playerLeft');
      socket.off('room:opponentReady');
      socket.off('room:bothReady');
      socket.off('game:start');
      socket.off('game:jutsuFired');
      socket.off('game:jutsuUpdate');
      socket.off('game:hit');
      socket.off('game:clash');
      socket.off('game:over');
      socket.off('error');
    };
  }, [socket]);

  // Charge animation loop
  const runChargeAnim = useCallback(() => {
    if (!isChargingRef.current) return;
    const elapsed = Date.now() - chargeStartRef.current;
    const val = Math.min(1, elapsed / 2200);
    const myIdx = myRole === 'host' ? 0 : 1;
    setChargeVal(prev => { const n=[...prev]; n[myIdx]=val; return n; });
    chargeAnimRef.current = requestAnimationFrame(runChargeAnim);
  }, [myRole]);

  const startCharge = useCallback(() => {
    if (gamePhaseRef.current !== 'playing' || isChargingRef.current) return;
    isChargingRef.current = true;
    chargeStartRef.current = Date.now();
    socket?.emit('game:chargeStart', { roomCode });
    chargeAnimRef.current = requestAnimationFrame(runChargeAnim);
  }, [socket, roomCode, runChargeAnim]);

  const releaseCharge = useCallback(() => {
    if (!isChargingRef.current) return;
    isChargingRef.current = false;
    if (chargeAnimRef.current) cancelAnimationFrame(chargeAnimRef.current);
    const myIdx = myRole === 'host' ? 0 : 1;
    setChargeVal(prev => { const n=[...prev]; n[myIdx]=0; return n; });
    socket?.emit('game:chargeRelease', { roomCode });
  }, [socket, roomCode, myRole]);

  const markReady = useCallback(() => {
    socket?.emit('room:ready', { roomCode });
  }, [socket, roomCode]);

  const surrender = useCallback(() => {
    socket?.emit('game:surrender', { roomCode });
  }, [socket, roomCode]);

  const leaveRoom = useCallback(() => {
    socket?.emit('room:leave', { roomCode });
  }, [socket, roomCode]);

  return {
    gamePhase, countdown, myRole, roomInfo, hp, chargeVal,
    jutsuPos, jutsuVisible, lastHit, gameOver, opponent,
    startCharge, releaseCharge, markReady, surrender, leaveRoom,
  };
}
