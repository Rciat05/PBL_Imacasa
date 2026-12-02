import { useState } from 'react';
import { EQUIPO_CONFIG } from '../data/config';
import './Login.css';
import logokey from '../assets/logokey.png';

export default function Login({ usuario, setUsuario, onLogin }) {
  const [password, setPassword] = useState('imacasa2026');
  const [verPassword, setVerPassword] = useState(false);

  return (
    <div className="login">
      {/* ---------- Izquierda: formulario ---------- */}
      <section className="login-form-side">
        <div className="login-brand">
           <img src={logokey} alt="Key Institute" className="login-logo" />
          <span className="login-brand-text">Key Institute • IMACASA</span>
        </div>

        <div className="login-box">
          <p className="login-eyebrow">Vision AI</p>
          <h1>Acceso al sistema de calidad</h1>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onLogin();
            }}
          >
            <label htmlFor="user">Usuario</label>
            <div className="field">
              <input
                id="user"
                type="text"
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
                placeholder="nombre@imacasa.com"
                autoComplete="username"
                required
              />
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" />
              </svg>
            </div>

            <label htmlFor="pass">Contraseña</label>
            <div className="field">
              <input
                id="pass"
                type={verPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Contraseña"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="eye"
                onClick={() => setVerPassword(!verPassword)}
                aria-label={verPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  {verPassword ? (
                    <>
                      <path d="M3 3l18 18" />
                      <path d="M10.6 6.1A10.6 10.6 0 0 1 12 6c5.5 0 9 6 9 6a16 16 0 0 1-3.2 3.9M6.6 6.7A15.6 15.6 0 0 0 3 12s3.5 6 9 6c1.4 0 2.7-.4 3.8-.9" />
                    </>
                  ) : (
                    <>
                      <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z" />
                      <circle cx="12" cy="12" r="3" />
                    </>
                  )}
                </svg>
              </button>
            </div>

            <button type="submit" className="login-btn">Iniciar sesión</button>
          </form>
        </div>

        <p className="login-foot">
          {EQUIPO_CONFIG.nombreEquipo} • {EQUIPO_CONFIG.estacionAsignada}
        </p>
      </section>

      {/* ---------- Derecha: visual tecnológico ---------- */}
      <section className="login-art" aria-hidden="true">
        <div className="login-art-card">
          <div className="lens">
  <svg viewBox="0 0 48 48" width="46" height="46" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {/* esquinas del cuadro de detección */}
    <path d="M6 15V8a2 2 0 0 1 2-2h7" />
    <path d="M33 6h7a2 2 0 0 1 2 2v7" />
    <path d="M42 33v7a2 2 0 0 1-2 2h-7" />
    <path d="M15 42H8a2 2 0 0 1-2-2v-7" />
    {/* machete en diagonal: hoja y mango */}
    <path d="M17 31 33 15" />
    <path d="M33 15l-2 8-6-6z" fill="currentColor" fillOpacity="0.25" />
    <path d="M17 31l-4 4" strokeWidth="3.2" />
  </svg>
</div>
          <h2>Inspección visual asistida por IA</h2>
          <p>PC08 • PC10 • PC12</p>
        </div>
      </section>
    </div>
  );
}