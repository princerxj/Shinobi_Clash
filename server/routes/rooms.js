import express from 'express';
import Room from '../models/Room.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

const genCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
};

// POST /api/rooms/create
router.post('/create', protect, async (req, res) => {
  try {
    // Close any existing waiting rooms by this user
    await Room.deleteMany({ host: req.user._id, status: 'waiting' });

    let code, exists;
    do {
      code = genCode();
      exists = await Room.findOne({ code });
    } while (exists);

    const room = await Room.create({ code, host: req.user._id });
    await room.populate('host', 'username avatar');

    return res.status(201).json({ room });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/rooms/join
router.post('/join', protect, async (req, res) => {
  const { code } = req.body;
  if (!code) return res.status(400).json({ message: 'Room code required' });

  try {
    const room = await Room.findOne({ code: code.toUpperCase() })
      .populate('host', 'username avatar')
      .populate('guest', 'username avatar');

    if (!room) return res.status(404).json({ message: 'Room not found' });
    if (room.status !== 'waiting') return res.status(400).json({ message: 'Room is not available' });
    if (room.host._id.toString() === req.user._id.toString())
      return res.status(400).json({ message: 'You are the host of this room' });
    if (room.guest) return res.status(400).json({ message: 'Room is full' });

    room.guest = req.user._id;
    await room.save();
    await room.populate('guest', 'username avatar');

    return res.json({ room });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/rooms/list
router.get('/list', protect, async (req, res) => {
  try {
    const rooms = await Room.find({ status: 'waiting' })
      .populate('host', 'username avatar')
      .sort({ createdAt: -1 })
      .limit(20);
    return res.json(rooms);
  } catch (err) {
    return res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/rooms/:code
router.get('/:code', protect, async (req, res) => {
  try {
    const room = await Room.findOne({ code: req.params.code.toUpperCase() })
      .populate('host', 'username avatar')
      .populate('guest', 'username avatar')
      .populate('winner', 'username avatar');
    if (!room) return res.status(404).json({ message: 'Room not found' });
    return res.json({ room });
  } catch (err) {
    return res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/rooms/:code
router.delete('/:code', protect, async (req, res) => {
  try {
    const room = await Room.findOne({ code: req.params.code.toUpperCase() });
    if (!room) return res.status(404).json({ message: 'Room not found' });
    if (room.host.toString() !== req.user._id.toString())
      return res.status(403).json({ message: 'Only the host can delete this room' });

    await room.deleteOne();
    return res.json({ message: 'Room deleted' });
  } catch (err) {
    return res.status(500).json({ message: 'Server error' });
  }
});

export default router;
