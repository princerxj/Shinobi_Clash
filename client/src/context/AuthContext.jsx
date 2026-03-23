import { createContext, useContext, useEffect, useReducer } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

const initialState = { user: null, loading: true };

function reducer(state, action) {
  switch (action.type) {
    case 'SET_USER':    return { user: action.payload, loading: false };
    case 'CLEAR_USER':  return { user: null, loading: false };
    case 'SET_LOADING': return { ...state, loading: action.payload };
    default:            return state;
  }
}

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  // Restore session on mount
  useEffect(() => {
    api.get('/api/auth/me')
      .then(res => dispatch({ type: 'SET_USER', payload: res.data.user }))
      .catch(() => dispatch({ type: 'CLEAR_USER' }));
  }, []);

  const login = (user, token) => {
    if (token) sessionStorage.setItem('shinobi_token', token);
    dispatch({ type: 'SET_USER', payload: user });
  };

  const logout = async () => {
    try { await api.post('/api/auth/logout'); } catch {}
    sessionStorage.removeItem('shinobi_token');
    dispatch({ type: 'CLEAR_USER' });
  };

  return (
    <AuthContext.Provider value={{ ...state, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
