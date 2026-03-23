# ⚔ Shinobi Clash — MERN Stack Real-Time Battle Game

A full-stack real-time 1v1 browser battle game built with **MongoDB, Express, React, Node.js**, **Socket.io**, and **SCSS Modules**.

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- MongoDB running locally (or a MongoDB Atlas URI)

### 1. Setup Server
```bash
cd server
npm install
# Edit .env if needed (MONGO_URI, JWT_SECRET, etc.)
npm run dev
```

### 2. Setup Client
```bash
cd client
npm install
# Drop your naruto.mp4 and sasuke.mp4 into client/src/assets/
npm run dev
```

Open **http://localhost:5173**

---

## 🎮 How to Play

1. **Register** an account and pick your shinobi (Naruto 🍥 or Sasuke ⚡)
2. In the **Lobby**, create a room and share the 6-char code with a friend
3. Or paste a code to join an open room
4. Once both players are in, click **Ready**
5. A 3-second countdown begins — then battle!

### Controls
| Key | Action |
|-----|--------|
| `SPACE` | Hold to charge chakra, release to fire jutsu |

- **Longer charge = more damage** (up to 60 damage at full power)
- **Mid-air collision** = CLASH — both take shared damage
- First to **0 HP** loses

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite |
| Styling | SCSS Modules (zero Tailwind) |
| Routing | React Router v6 |
| State | Context API + useReducer |
| HTTP | Axios |
| Realtime | Socket.io-client |
| Backend | Node.js + Express |
| Database | MongoDB + Mongoose |
| Auth | JWT (httpOnly cookie) + bcryptjs |
| Realtime Server | Socket.io v4 |

---

## 📁 Project Structure

```
shinobi-clash/
├── server/           # Express + Socket.io backend
│   ├── models/       # Mongoose schemas (User, Room)
│   ├── routes/       # REST API (auth, rooms)
│   ├── middleware/   # JWT auth guard
│   ├── socket/       # Server-authoritative game loop
│   └── index.js
│
└── client/           # React + Vite frontend
    └── src/
        ├── assets/       ← PUT naruto.mp4 & sasuke.mp4 HERE
        ├── components/   # Navbar
        ├── context/      # AuthContext, SocketContext
        ├── hooks/        # useGame (all socket game logic)
        ├── pages/        # Auth, Lobby, Game
        └── styles/       # SCSS variables & mixins
```

---

## ⚙️ Environment Variables

### server/.env
```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/shinobi-clash
JWT_SECRET=change_this_to_something_secret
CLIENT_URL=http://localhost:5173
NODE_ENV=development
```

### client/.env
```env
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
```

---

## 🎥 Adding Your Video Assets

Place your jutsu videos in:
```
client/src/assets/naruto.mp4
client/src/assets/sasuke.mp4
```

These are the existing Naruto and Sasuke effect videos. They render with `mix-blend-mode: screen` so the arena background must stay dark (#050308) for correct blending.

---

## 🔐 Security Notes

- Passwords hashed with bcrypt (saltRounds: 12)
- JWT stored in httpOnly, sameSite=strict cookies
- All room routes protected by JWT middleware
- Socket.io connections verified via JWT on handshake
- Room host-only actions verified server-side

---

## 🏗 Game Architecture

The server is **fully authoritative** — clients only send input events:

```
Client            Server
  |                 |
  |-- chargeStart ->|  Records timestamp
  |-- chargeRelease->|  Calculates power, fires jutsu
  |                 |-- 20hz tick loop
  |                 |   Moves jutsu, checks collisions
  |<- jutsuUpdate --|  Positions broadcast to both
  |<- hit / clash --|  Damage applied, HP updated
  |<- game:over   --|  Winner decided, DB updated
```

---

## 🙏 Credits

- **Project Inspiration & Assets**: This project is inspired by [@gprem09](https://github.com/gprem09)'s **[naruto](https://github.com/gprem09/naruto)** repository
- **Assets Attribution**: All assets belong to [@gprem09](https://github.com/gprem09) — thanks for the creative foundation!

---