import { useState } from 'react';
import './App.css';
import Login from './components/Login';
import Dashboard from './components/Dashboard';

export default function App() {
  const [autenticado, setAutenticado] = useState(false);
  const [usuario, setUsuario] = useState('operador.pc12@imacasa.com');

  if (!autenticado) {
    return (
      <Login
        usuario={usuario}
        setUsuario={setUsuario}
        onLogin={() => setAutenticado(true)}
      />
    );
  }

  return <Dashboard usuario={usuario} onLogout={() => setAutenticado(false)} />;
}