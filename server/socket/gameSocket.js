import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Room from '../models/Room.js';

// In-memory game state
// Map<roomCode, GameState>
const gameStates = new Map();

const BASE_SPEED    = 0.0016; // fraction per ms
const TICK_MS       = 50;     // 20hz
const MAX_CHARGE_MS = 2200;

function createGameState(hostId, guestId) {
  return {
    hostId:   hostId.toString(),
    guestId:  guestId.toString(),
    hp:       [100, 100],
    jutsu: [
      { fired: false, x: 0.04, power: 0, chargeStart: null },
      { fired: false, x: 0.96, power: 0, chargeStart: null },
    ],
    interval: null,
    over:     false,
    readyFlags: { host: false, guest: false },
  };
}

export function initGameSocket(io) {

  // Auth middleware for sockets
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('No token'));
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      if (!user) return next(new Error('User not found'));
      socket.user = user;
      next();
    } catch {
      next(new Error('Auth failed'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user._id.toString();
    console.log(`🔌 Socket connected: ${socket.user.username}`);

    // ── room:join ───────────────────────────────────────────
    socket.on('room:join', async ({ roomCode }) => {
      try {
        const room = await Room.findOne({ code: roomCode })
          .populate('host', 'username avatar stats')
          .populate('guest', 'username avatar stats');

        if (!room) return socket.emit('error', { message: 'Room not found' });

        socket.join(roomCode);
        socket.roomCode = roomCode;

        const isHost  = room.host._id.toString() === userId;
        const isGuest = room.guest && room.guest._id.toString() === userId;

        if (!isHost && !isGuest) return socket.emit('error', { message: 'Not in this room' });

        // Notify the other player
        socket.to(roomCode).emit('room:playerJoined', {
          player: isHost ? 'host' : 'guest',
          user: { username: socket.user.username, avatar: socket.user.avatar },
        });

        // Send current room state to the joiner
        socket.emit('room:state', {
          room: {
            code: room.code,
            host: { username: room.host.username, avatar: room.host.avatar, stats: room.host.stats },
            guest: room.guest
              ? { username: room.guest.username, avatar: room.guest.avatar, stats: room.guest.stats }
              : null,
            status: room.status,
          },
          yourRole: isHost ? 'host' : 'guest',
        });
      } catch (err) {
        console.error(err);
        socket.emit('error', { message: 'Server error' });
      }
    });

    // ── room:leave ──────────────────────────────────────────
    socket.on('room:leave', async ({ roomCode }) => {
      socket.leave(roomCode);
      socket.to(roomCode).emit('room:playerLeft', { username: socket.user.username });

      // If game was in progress, end it
      const state = gameStates.get(roomCode);
      if (state && !state.over) {
        const winnerIdx = state.hostId === userId ? 1 : 0;
        await endGame(io, roomCode, winnerIdx, 'disconnect');
      }
    });

    // ── room:ready ──────────────────────────────────────────
    socket.on('room:ready', async ({ roomCode }) => {
      try {
        const room = await Room.findOne({ code: roomCode })
          .populate('host', 'username avatar')
          .populate('guest', 'username avatar');

        if (!room || !room.guest) return;

        const isHost = room.host._id.toString() === userId;
        const role   = isHost ? 'host' : 'guest';

        // Init state if not yet
        if (!gameStates.has(roomCode)) {
          gameStates.set(roomCode, createGameState(room.host._id, room.guest._id));
        }

        const state = gameStates.get(roomCode);
        state.readyFlags[role] = true;

        socket.to(roomCode).emit('room:opponentReady');

        if (state.readyFlags.host && state.readyFlags.guest) {
          // Both ready — update room, start countdown
          room.status = 'playing';
          await room.save();

          io.to(roomCode).emit('room:bothReady', {
            hostUser:  { username: room.host.username,  avatar: room.host.avatar },
            guestUser: { username: room.guest.username, avatar: room.guest.avatar },
          });

          // Start after 3s countdown
          setTimeout(() => startGame(io, roomCode), 3000);
        }
      } catch (err) {
        console.error(err);
      }
    });

    // ── game:chargeStart ────────────────────────────────────
    socket.on('game:chargeStart', ({ roomCode }) => {
      const state = gameStates.get(roomCode);
      if (!state || state.over) return;

      const idx = state.hostId === userId ? 0 : 1;
      if (!state.jutsu[idx].fired && state.jutsu[idx].chargeStart === null) {
        state.jutsu[idx].chargeStart = Date.now();
      }
    });

    // ── game:chargeRelease ──────────────────────────────────
    socket.on('game:chargeRelease', ({ roomCode }) => {
      const state = gameStates.get(roomCode);
      if (!state || state.over) return;

      const idx = state.hostId === userId ? 0 : 1;
      const j   = state.jutsu[idx];

      if (j.chargeStart === null || j.fired) return;

      const elapsed = Date.now() - j.chargeStart;
      j.power       = Math.min(1, elapsed / MAX_CHARGE_MS);
      j.chargeStart = null;

      if (j.power < 0.05) { j.power = 0; return; }

      j.fired = true;
      j.x     = idx === 0 ? 0.04 : 0.96;

      io.to(roomCode).emit('game:jutsuFired', {
        player: idx === 0 ? 'host' : 'guest',
        power:  j.power,
        startX: j.x,
      });
    });

    // ── game:surrender ──────────────────────────────────────
    socket.on('game:surrender', async ({ roomCode }) => {
      const state = gameStates.get(roomCode);
      if (!state || state.over) return;

      const loserIdx  = state.hostId === userId ? 0 : 1;
      const winnerIdx = loserIdx === 0 ? 1 : 0;
      await endGame(io, roomCode, winnerIdx, 'surrender');
    });

    // ── disconnect ──────────────────────────────────────────
    socket.on('disconnect', async () => {
      console.log(`🔌 Disconnected: ${socket.user.username}`);
      if (socket.roomCode) {
        socket.to(socket.roomCode).emit('room:playerLeft', { username: socket.user.username });
        const state = gameStates.get(socket.roomCode);
        if (state && !state.over) {
          const winnerIdx = state.hostId === userId ? 1 : 0;
          await endGame(io, socket.roomCode, winnerIdx, 'disconnect');
        }
      }
    });
  });
}

// ── Game tick ─────────────────────────────────────────────────
function startGame(io, roomCode) {
  const state = gameStates.get(roomCode);
  if (!state) return;

  io.to(roomCode).emit('game:start', { seed: Math.random() });

  state.interval = setInterval(() => tick(io, roomCode), TICK_MS);
}

async function tick(io, roomCode) {
  const state = gameStates.get(roomCode);
  if (!state || state.over) return;

  const [j0, j1] = state.jutsu;

  // Move jutsu
  if (j0.fired) j0.x += (BASE_SPEED + j0.power * 0.0009) * TICK_MS;
  if (j1.fired) j1.x -= (BASE_SPEED + j1.power * 0.0009) * TICK_MS;

  // Emit positions
  io.to(roomCode).emit('game:jutsuUpdate', { positions: [j0.x, j1.x] });

  // Collision — both in flight
  if (j0.fired && j1.fired && Math.abs(j0.x - j1.x) < 0.09) {
    const dmg = Math.round((j0.power + j1.power) * 13);
    resetJutsu(state, 0);
    resetJutsu(state, 1);

    state.hp[0] = Math.max(0, state.hp[0] - dmg);
    state.hp[1] = Math.max(0, state.hp[1] - dmg);

    io.to(roomCode).emit('game:clash', { damage: dmg, hp: [...state.hp] });

    if (state.hp[0] <= 0 || state.hp[1] <= 0) {
      const winnerIdx = state.hp[0] > state.hp[1] ? 0 : state.hp[1] > state.hp[0] ? 1 : -1;
      await endGame(io, roomCode, winnerIdx, 'normal');
    }
    return;
  }

  // Boundary hits
  if (j0.fired && j0.x > 0.93) {
    const dmg = Math.round(12 + j0.power * 48);
    resetJutsu(state, 0);
    state.hp[1] = Math.max(0, state.hp[1] - dmg);
    io.to(roomCode).emit('game:hit', { target: 'guest', damage: dmg, hp: [...state.hp] });
    if (state.hp[1] <= 0) await endGame(io, roomCode, 0, 'normal');
    return;
  }

  if (j1.fired && j1.x < 0.07) {
    const dmg = Math.round(12 + j1.power * 48);
    resetJutsu(state, 1);
    state.hp[0] = Math.max(0, state.hp[0] - dmg);
    io.to(roomCode).emit('game:hit', { target: 'host', damage: dmg, hp: [...state.hp] });
    if (state.hp[0] <= 0) await endGame(io, roomCode, 1, 'normal');
    return;
  }
}

function resetJutsu(state, idx) {
  state.jutsu[idx].fired       = false;
  state.jutsu[idx].chargeStart = null;
  state.jutsu[idx].x           = idx === 0 ? 0.04 : 0.96;
}

async function endGame(io, roomCode, winnerIdx, reason) {
  const state = gameStates.get(roomCode);
  if (!state || state.over) return;

  state.over = true;
  clearInterval(state.interval);

  const winnerRole = winnerIdx === 0 ? 'host' : winnerIdx === 1 ? 'guest' : 'draw';

  io.to(roomCode).emit('game:over', {
    winner:   winnerRole,
    reason,
    finalHp:  [...state.hp],
  });

  // Update DB
  try {
    const room = await Room.findOne({ code: roomCode });
    if (!room) return;

    room.status = 'finished';

    if (winnerIdx === 0) {
      room.winner = state.hostId;
      await User.findByIdAndUpdate(state.hostId,  { $inc: { 'stats.wins': 1 } });
      await User.findByIdAndUpdate(state.guestId, { $inc: { 'stats.losses': 1 } });
    } else if (winnerIdx === 1) {
      room.winner = state.guestId;
      await User.findByIdAndUpdate(state.guestId, { $inc: { 'stats.wins': 1 } });
      await User.findByIdAndUpdate(state.hostId,  { $inc: { 'stats.losses': 1 } });
    } else {
      await User.findByIdAndUpdate(state.hostId,  { $inc: { 'stats.draws': 1 } });
      await User.findByIdAndUpdate(state.guestId, { $inc: { 'stats.draws': 1 } });
    }

    await room.save();
  } catch (err) {
    console.error('endGame DB error:', err);
  }

  gameStates.delete(roomCode);
}
