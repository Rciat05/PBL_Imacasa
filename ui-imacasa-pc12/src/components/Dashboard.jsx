import { useEffect, useRef, useState } from 'react';
import { API_CONFIG, EQUIPO_CONFIG } from '../data/config';
import {
  DEFECT_LABELS,
  ESCENARIOS_PC12,
  ESTACIONES,
  HISTORIAL_INICIAL,
} from '../data/mockdata.js';
import './Dashboard.css';

function formatDefecto(label) {
  if (!label || label === '—' || label === 'Ninguno') return label;
  const key = String(label).toLowerCase();
  return DEFECT_LABELS[key] || label;
}

export default function Dashboard({ usuario, onLogout }) {
  const [estacionActiva, setEstacionActiva] = useState('PC12');
  const [escenarioIdx, setEscenarioIdx] = useState(1);

  // Estado para análisis real vía POST /predict
  const [modoReal, setModoReal] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [errorApi, setErrorApi] = useState('');
  const [imagenUrl, setImagenUrl] = useState('');
  const [nombreArchivo, setNombreArchivo] = useState('');
  const [resultadoApi, setResultadoApi] = useState(null);
  const [imgRenderedSize, setImgRenderedSize] = useState({ width: 1, height: 1 });

  // Historial en estado para ir sumando cada análisis real
  const [historial, setHistorial] = useState(HISTORIAL_INICIAL);

  const [filtroEstacion, setFiltroEstacion] = useState('TODAS');
  const [filtroDefecto, setFiltroDefecto] = useState('TODOS');
  const [filtroFecha, setFiltroFecha] = useState('');

  const fileInputRef = useRef(null);
  const imgRef = useRef(null);

  useEffect(() => {
    return () => {
      if (imagenUrl) URL.revokeObjectURL(imagenUrl);
    };
  }, [imagenUrl]);

  const actualizarTamanoRenderizado = () => {
    if (imgRef.current) {
      const { clientWidth, clientHeight } = imgRef.current;
      if (clientWidth > 0 && clientHeight > 0) {
        setImgRenderedSize({ width: clientWidth, height: clientHeight });
      }
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorApi('');
    setCargando(true);
    setEstacionActiva('PC12');

    if (imagenUrl) URL.revokeObjectURL(imagenUrl);
    const localUrl = URL.createObjectURL(file);
    setImagenUrl(localUrl);
    setNombreArchivo(file.name);
    setModoReal(true);

    try {
      const token = btoa(`${API_CONFIG.username}:${API_CONFIG.password}`);
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch(`${API_CONFIG.baseUrl}/predict`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${token}`,
          'ngrok-skip-browser-warning': 'true',
        },
        body: formData,
      });

      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`Error ${res.status}: ${txt || 'Fallo en /predict'}`);
      }

      const data = await res.json();
      const detecciones = Array.isArray(data.detections) ? data.detections : [];
      const principal = detecciones[0]?.label || 'Ninguno';
      const confPct =
        typeof data.confidence === 'number'
          ? `${(data.confidence * 100).toFixed(1)}%`
          : String(data.confidence ?? '—');

      setResultadoApi({
        ...data,
        detecciones,
        confianzaTexto: confPct,
        defectoPrincipal: principal,
      });

      const ahora = new Date();
      const fechaStr = ahora.toISOString().slice(0, 10);
      const horaStr = ahora.toTimeString().slice(0, 8);
      const idPieza = `IMG-${String(ahora.getTime()).slice(-4)}`;

      setHistorial((prev) => [
        {
          id: idPieza,
          fecha: fechaStr,
          hora: horaStr,
          estacion: 'PC12',
          veredicto: data.verdict || (detecciones.length > 0 ? 'DEFECTO' : 'OK'),
          defecto: detecciones.length > 0 ? String(principal).toLowerCase() : '—',
          confianza: confPct,
        },
        ...prev,
      ]);
    } catch (err) {
      setErrorApi(err.message || 'No se pudo conectar con la API');
    } finally {
      setCargando(false);
      e.target.value = '';
    }
  };

  const actualSim = ESCENARIOS_PC12[escenarioIdx];

  const veredictoActual = modoReal
  ? resultadoApi?.verdict || (cargando ? 'ANALIZANDO...' : '—')
  : actualSim.veredicto;

  const confianzaActual = modoReal
    ? resultadoApi?.confianzaTexto || '—'
    : actualSim.confianza;

  const defectoActual = modoReal
    ? resultadoApi?.detecciones?.length
      ? formatDefecto(resultadoApi.defectoPrincipal)
      : 'Ninguno'
    : formatDefecto(actualSim.defecto);

  const latenciaTexto = modoReal
    ? resultadoApi?.inference_ms != null
      ? `Latencia: ${resultadoApi.inference_ms} ms`
      : cargando
      ? 'Procesando...'
      : 'Latencia: —'
    : 'Latencia: 14.2 ms (sim)';

  const historialFiltrado = historial.filter((row) => {
    const matchEstacion = filtroEstacion === 'TODAS' || row.estacion === filtroEstacion;
    const matchDefecto =
      filtroDefecto === 'TODOS' ||
      String(row.defecto).toLowerCase() === filtroDefecto.toLowerCase();
    const matchFecha = !filtroFecha || row.fecha === filtroFecha;
    return matchEstacion && matchDefecto && matchFecha;
  });

  const [origW, origH] = Array.isArray(resultadoApi?.image_size)
    ? resultadoApi.image_size
    : [1, 1];
  const scaleX = imgRenderedSize.width / (origW || 1);
  const scaleY = imgRenderedSize.height / (origH || 1);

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
              <span className="card-title">
                {modoReal ? `Imagen analizada: ${nombreArchivo}` : 'Cámara Industrial Basler ace 2 (Global Shutter)'}
              </span>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={handleFileChange}
                />
                <button
                  type="button"
                  className="btn-sim"
                  style={{ background: '#0096c7', color: '#fff', borderColor: '#0096c7' }}
                  disabled={cargando}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {cargando ? 'Analizando...' : 'Subir foto'}
                </button>
              </div>
            </div>

            {errorApi && (
              <div style={{ color: '#dc2626', fontSize: '0.82rem', marginBottom: '8px' }}>
                {errorApi}
              </div>
            )}

            <div className="camera-viewport" style={{ position: 'relative' }}>
              <div className="cam-overlay-top">
                <span>
                  ESTACIÓN: {estacionActiva} |{' '}
                  {modoReal && resultadoApi?.image_size
                    ? `${resultadoApi.image_size[0]}×${resultadoApi.image_size[1]} px`
                    : '2448×2048 px'}
                </span>
                <span>{modoReal ? `MODO: ${resultadoApi?.mode || 'c'}` : 'ESCALA: 0.08 mm/px'}</span>
              </div>

              {modoReal && imagenUrl ? (
                <div style={{ position: 'relative', display: 'inline-block', maxWidth: '100%' }}>
                  <img
                    ref={imgRef}
                    src={imagenUrl}
                    alt={nombreArchivo}
                    onLoad={actualizarTamanoRenderizado}
                    style={{ maxHeight: '260px', maxWidth: '100%', display: 'block', borderRadius: '6px' }}
                  />
                  {resultadoApi?.detecciones?.map((det, idx) => {
                    if (!Array.isArray(det.bbox) || det.bbox.length < 4) return null;
                    const [x1, y1, x2, y2] = det.bbox;
                    const left = x1 * scaleX;
                    const top = y1 * scaleY;
                    const width = (x2 - x1) * scaleX;
                    const height = (y2 - y1) * scaleY;
                    const etiqueta = `${det.label || 'defecto'} ${
                      typeof det.score === 'number' ? `${(det.score * 100).toFixed(0)}%` : ''
                    }`;

                    return (
                      <div
                        key={idx}
                        style={{
                          position: 'absolute',
                          left: `${left}px`,
                          top: `${top}px`,
                          width: `${Math.max(width, 2)}px`,
                          height: `${Math.max(height, 2)}px`,
                          border: '2px solid #ef4444',
                          backgroundColor: 'rgba(239, 68, 68, 0.18)',
                          pointerEvents: 'none',
                        }}
                      >
                        <span
                          style={{
                            position: 'absolute',
                            top: '-18px',
                            left: '-2px',
                            background: '#ef4444',
                            color: '#fff',
                            fontSize: '10px',
                            fontWeight: 700,
                            padding: '1px 4px',
                            borderRadius: '3px',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {etiqueta}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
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

                  <circle cx="57" cy="100" r="6" fill={actualSim.id === 'DEF-02' ? '#ef4444' : '#0f172a'} stroke="#64748b" strokeWidth="1.5" />
                  <circle cx="95" cy="95" r="4" fill="#cbd5e1" />
                  <circle cx="145" cy="95" r="4" fill="#cbd5e1" />

                  {actualSim.bbox && (
                    <g>
                      <rect
                        x={actualSim.bbox.x}
                        y={actualSim.bbox.y}
                        width={actualSim.bbox.w}
                        height={actualSim.bbox.h}
                        fill="rgba(239, 68, 68, 0.2)"
                        stroke="#ef4444"
                        strokeWidth="2"
                        strokeDasharray="4 2"
                      />
                      <text
                        x={actualSim.bbox.x}
                        y={actualSim.bbox.y - 5}
                        fill="#fca5a5"
                        fontSize="10"
                        fontWeight="bold"
                        fontFamily="monospace"
                      >
                        {actualSim.bbox.label}
                      </text>
                    </g>
                  )}
                </svg>
              )}
            </div>

            <div className="sim-controls">
              {ESCENARIOS_PC12.map((esc, idx) => (
                <button
                  key={esc.id}
                  className="btn-sim"
                  style={
                    !modoReal && idx === escenarioIdx
                      ? { background: '#0b2545', color: 'white', borderColor: '#0b2545' }
                      : {}
                  }
                  onClick={() => {
                    setModoReal(false);
                    setErrorApi('');
                    setEstacionActiva('PC12');
                    setEscenarioIdx(idx);
                  }}
                >
                  {esc.veredicto === 'OK' ? '✓ Pieza OK' : `✕ ${formatDefecto(esc.defecto)}`}
                </button>
              ))}
            </div>
          </div>

          {/* PANEL DE RESULTADO DE INFERENCIA */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Resultado de Inferencia IA</span>
              <span style={{ fontSize: '0.78rem', color: '#64748b' }}>{latenciaTexto}</span>
            </div>

            <div
              className={`verdict-banner ${
                veredictoActual === 'OK' ? 'verdict-ok' : 'verdict-defect'
              }`}
            >
              <div>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase' }}>
                  Veredicto de Calidad
                </div>
                <div className="verdict-big">{veredictoActual}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700 }}>CONFIANZA</div>
                <div className="verdict-big">{confianzaActual}</div>
              </div>
            </div>

            <div className="metric-row">
              <span className="metric-label">Estación Activa</span>
              <span className="metric-val">{estacionActiva} — Inyectado</span>
            </div>
            <div className="metric-row">
              <span className="metric-label">Tipo de Defecto</span>
              <span className="metric-val">{defectoActual}</span>
            </div>

            {modoReal && resultadoApi && (
              <div className="metric-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '6px' }}>
                <span className="metric-label">
                  Detecciones ({resultadoApi.detecciones.length})
                </span>
                {resultadoApi.detecciones.length === 0 ? (
                  <span className="metric-val">Sin cajas detectadas</span>
                ) : (
                  <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.85rem' }}>
                    {resultadoApi.detecciones.map((d, i) => (
                      <li key={i}>
                        <strong>{formatDefecto(d.label)}</strong> — score:{' '}
                        {typeof d.score === 'number' ? `${(d.score * 100).toFixed(1)}%` : d.score}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {!modoReal && (
              <>
                <div className="metric-row">
                  <span className="metric-label">Zona Inspeccionada</span>
                  <span className="metric-val">{actualSim.zona}</span>
                </div>
                <div className="metric-row">
                  <span className="metric-label">Esquema Óptico</span>
                  <span className="metric-val">{actualSim.iluminacion}</span>
                </div>
              </>
            )}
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
              <option value="burr">burr — Rebaba</option>
              <option value="dent">dent — Golpe / rayón</option>
              <option value="rust">rust — Óxido</option>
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
              {historialFiltrado.map((item, idx) => (
                <tr key={`${item.id}-${idx}`}>
                  <td><strong>{item.id}</strong></td>
                  <td>{item.fecha}</td>
                  <td>{item.hora}</td>
                  <td><strong>{item.estacion}</strong></td>
                  <td>
                    <span className={item.veredicto === 'OK' ? 'badge-ok' : 'badge-def'}>
                      {item.veredicto}
                    </span>
                  </td>
                  <td>{formatDefecto(item.defecto)}</td>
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