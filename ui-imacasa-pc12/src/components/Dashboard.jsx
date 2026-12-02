import { useState } from 'react';
import { EQUIPO_CONFIG } from '../data/config';
import { ESTACIONES, ESCENARIOS_PC12, HISTORIAL_INICIAL } from '../data/mockdata.js';
import './Dashboard.css';

export default function Dashboard({ usuario, onLogout }) {
  const [estacionActiva, setEstacionActiva] = useState('PC12');
  const [escenarioIdx, setEscenarioIdx] = useState(1);

  const [filtroEstacion, setFiltroEstacion] = useState('TODAS');
  const [filtroDefecto, setFiltroDefecto] = useState('TODOS');
  const [filtroFecha, setFiltroFecha] = useState('');

  const actual = ESCENARIOS_PC12[escenarioIdx];

  const historialFiltrado = HISTORIAL_INICIAL.filter((row) => {
    const matchEstacion = filtroEstacion === 'TODAS' || row.estacion === filtroEstacion;
    const matchDefecto = filtroDefecto === 'TODOS' || row.defecto === filtroDefecto;
    const matchFecha = !filtroFecha || row.fecha === filtroFecha;
    return matchEstacion && matchDefecto && matchFecha;
  });

  return (
    <div>
      {/* BARRA SUPERIOR */}
      <header className="topbar">
        <div className="topbar-left">
          <div>
            <div className="topbar-title">IMACASA • Visión Artificial en Línea</div>
            <div className="topbar-sub">
              {EQUIPO_CONFIG.nombreEquipo} | {EQUIPO_CONFIG.integrantes.join(', ')}
            </div>
          </div>
        </div>
        <div className="topbar-right">
          <span>Operador: <strong>{usuario}</strong></span>
          <button className="btn-logout" onClick={onLogout}>
            Cerrar sesión
          </button>
        </div>
      </header>

      <main className="container">
        {/* SELECTOR DE LAS 3 ESTACIONES */}
        <div className="section-label">Arquitectura de Línea — Estaciones Integradas</div>
        <div className="stations-grid">
          {ESTACIONES.map((st) => (
            <div
              key={st.code}
              className={`station-card ${estacionActiva === st.code ? 'active' : ''}`}
              onClick={() => setEstacionActiva(st.code)}
            >
              <div>
                <div className="station-code">{st.code}</div>
                <div className="station-name">{st.name}</div>
              </div>
              <span className={`status-pill ${st.active ? 'pill-live' : 'pill-standby'}`}>
                {st.active ? '● Simulación Activa' : 'Integrada (Standby)'}
              </span>
            </div>
          ))}
        </div>

        {/* VISTA EN TIEMPO REAL */}
        <div className="section-label">
          Monitoreo en Tiempo Real — Estación {estacionActiva} {estacionActiva !== 'PC12' && '(Vista conceptual — Demo activa en PC12)'}
        </div>
        <div className="live-grid">
          {/* CÁMARA / FRAME ENTRANTE */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Cámara Industrial Basler ace 2 (Global Shutter)</span>
              <span style={{ fontSize: '0.78rem', color: '#0096c7', fontWeight: 700 }}>
                ID: {actual.piezaId}
              </span>
            </div>

            <div className="camera-viewport">
              <div className="cam-overlay-top">
                <span>ESTACIÓN: {estacionActiva} | 2448×2048 px</span>
                <span>ESCALA: 0.08 mm/px</span>
              </div>

              <svg width="380" height="170" viewBox="0 0 380 170">
                <line x1="20" y1="152" x2="360" y2="152" stroke="#475569" strokeWidth="1.5" />
                <text x="20" y="164" fill="#64748b" fontSize="9" fontFamily="monospace">
                  0mm ─────── 50mm ─────── 100mm ─────── 150mm
                </text>

                <path
                  d="M 180 78 L 355 72 L 362 96 L 180 112 Z"
                  fill="#94a3b8"
                  stroke="#cbd5e1"
                  strokeWidth="1.5"
                />

                <path
                  d="M 35 76 Q 25 95 35 114 L 182 114 L 182 76 Z"
                  fill="#1e293b"
                  stroke="#38bdf8"
                  strokeWidth="2"
                />

                <circle cx="57" cy="100" r="6" fill={actual.id === 'DEF-02' ? '#ef4444' : '#0f172a'} stroke="#64748b" strokeWidth="1.5" />
                <circle cx="95" cy="95" r="4" fill="#cbd5e1" />
                <circle cx="145" cy="95" r="4" fill="#cbd5e1" />

                {actual.bbox && (
                  <g>
                    <rect
                      x={actual.bbox.x}
                      y={actual.bbox.y}
                      width={actual.bbox.w}
                      height={actual.bbox.h}
                      fill="rgba(239, 68, 68, 0.2)"
                      stroke="#ef4444"
                      strokeWidth="2"
                      strokeDasharray="4 2"
                    />
                    <text
                      x={actual.bbox.x}
                      y={actual.bbox.y - 5}
                      fill="#fca5a5"
                      fontSize="10"
                      fontWeight="bold"
                      fontFamily="monospace"
                    >
                      {actual.bbox.label}
                    </text>
                  </g>
                )}
              </svg>
            </div>

            <div className="sim-controls">
              {ESCENARIOS_PC12.map((esc, idx) => (
                <button
                  key={esc.id}
                  className="btn-sim"
                  style={
                    idx === escenarioIdx
                      ? { background: '#0b2545', color: 'white', borderColor: '#0b2545' }
                      : {}
                  }
                  onClick={() => {
                    setEstacionActiva('PC12');
                    setEscenarioIdx(idx);
                  }}
                >
                  {esc.veredicto === 'OK' ? '✓ Pieza OK' : `✕ ${esc.defecto}`}
                </button>
              ))}
            </div>
          </div>

          {/* PANEL DE RESULTADO DE INFERENCIA */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Resultado de Inferencia IA</span>
              <span style={{ fontSize: '0.78rem', color: '#64748b' }}>Latencia: 14.2 ms</span>
            </div>

            <div
              className={`verdict-banner ${
                actual.veredicto === 'OK' ? 'verdict-ok' : 'verdict-defect'
              }`}
            >
              <div>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase' }}>
                  Veredicto de Calidad
                </div>
                <div className="verdict-big">{actual.veredicto}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700 }}>CONFIANZA</div>
                <div className="verdict-big">{actual.confianza}</div>
              </div>
            </div>

            <div className="metric-row">
              <span className="metric-label">Estación Activa</span>
              <span className="metric-val">{estacionActiva} — Inyectado</span>
            </div>
            <div className="metric-row">
              <span className="metric-label">Tipo de Defecto</span>
              <span className="metric-val">{actual.defecto}</span>
            </div>
            <div className="metric-row">
              <span className="metric-label">Zona Inspeccionada</span>
              <span className="metric-val">{actual.zona}</span>
            </div>
            <div className="metric-row">
              <span className="metric-label">Esquema Óptico</span>
              <span className="metric-val">{actual.iluminacion}</span>
            </div>
          </div>
        </div>

        {/* HISTORIAL FILTRABLE */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Historial de Inspecciones (Multi-Estación)</span>
            <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
              Mostrando {historialFiltrado.length} registros
            </span>
          </div>

          <div className="filters-bar">
            <select value={filtroEstacion} onChange={(e) => setFiltroEstacion(e.target.value)}>
              <option value="TODAS">Todas las estaciones (PC08, PC10, PC12)</option>
              <option value="PC08">PC08 — Enderezado</option>
              <option value="PC10">PC10 — Montaje</option>
              <option value="PC12">PC12 — Inyectado</option>
            </select>

            <select value={filtroDefecto} onChange={(e) => setFiltroDefecto(e.target.value)}>
              <option value="TODOS">Todos los defectos</option>
              <option value="Desface de cacha">Desface de cacha (PC10 y PC12)</option>
              <option value="Mal desbarbado">Mal desbarbado (PC12)</option>
              <option value="Pollera tapada">Pollera tapada (PC12)</option>
              <option value="Mal inyectado">Mal inyectado (PC12)</option>
              <option value="Óxido en hoja">Óxido en hoja (PC12)</option>
              <option value="Mal remachado">Mal remachado (PC10)</option>
              <option value="Torcido">Torcido (PC08)</option>
            </select>

            <input
              type="date"
              value={filtroFecha}
              onChange={(e) => setFiltroFecha(e.target.value)}
            />

            {(filtroEstacion !== 'TODAS' || filtroDefecto !== 'TODOS' || filtroFecha) && (
              <button
                className="btn-sim"
                onClick={() => {
                  setFiltroEstacion('TODAS');
                  setFiltroDefecto('TODOS');
                  setFiltroFecha('');
                }}
              >
                Limpiar filtros
              </button>
            )}
          </div>

          <table>
            <thead>
              <tr>
                <th>ID Pieza</th>
                <th>Fecha</th>
                <th>Hora</th>
                <th>Estación</th>
                <th>Veredicto</th>
                <th>Defecto Detectado</th>
                <th>Confianza</th>
              </tr>
            </thead>
            <tbody>
              {historialFiltrado.map((item) => (
                <tr key={item.id}>
                  <td><strong>{item.id}</strong></td>
                  <td>{item.fecha}</td>
                  <td>{item.hora}</td>
                  <td><strong>{item.estacion}</strong></td>
                  <td>
                    <span className={item.veredicto === 'OK' ? 'badge-ok' : 'badge-def'}>
                      {item.veredicto}
                    </span>
                  </td>
                  <td>{item.defecto}</td>
                  <td>{item.confianza}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="team-footer">
          Key Institute • Ingeniería de la IA — {EQUIPO_CONFIG.nombreEquipo}: {EQUIPO_CONFIG.integrantes.join(' • ')}
        </div>
      </main>
    </div>
  );
}