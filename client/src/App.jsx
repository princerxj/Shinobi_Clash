import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';
import Lobby from './pages/Lobby/Lobby';
import Game from './pages/Game/Game';

function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ display:'flex',alignItems:'center',justifyContent:'center',height:'100vh',color:'#ff8c00',fontFamily:'Orbitron,monospace',fontSize:'1.2rem' }}>Loading…</div>;
  return user ? children : <Navigate to="/login" replace />;
}

function PublicRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? <Navigate to="/lobby" replace /> : children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/lobby" replace />} />
        <Route path="/login"    element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
        <Route path="/lobby"    element={<PrivateRoute><Lobby /></PrivateRoute>} />
        <Route path="/game/:code" element={<PrivateRoute><Game /></PrivateRoute>} />
        <Route path="*"         element={<Navigate to="/lobby" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
